package avisos

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"
)

// Transporte permite ensaiar o processamento sem acessar o serviço Expo.
type Transporte interface {
	Enviar(context.Context, string, int64) (string, string, error)
	Recibo(context.Context, string) (string, error)
}
type expo struct{ cliente *http.Client }

// NovoExpo só deve ser usado quando o operador habilitar explicitamente o envio.
func NovoExpo() Transporte {
	return &expo{&http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

type resposta struct {
	Status  string `json:"status"`
	ID      string `json:"id"`
	Details struct {
		Error string `json:"error"`
	} `json:"details"`
}

func (e *expo) post(ctx context.Context, caminho string, body any, dst any) error {
	b, err := json.Marshal(body)
	if err != nil {
		return errors.New("corpo inválido")
	}
	req, err := http.NewRequestWithContext(ctx, "POST", "https://exp.host/--/api/v2/push/"+caminho, bytes.NewReader(b))
	if err != nil {
		return errors.New("requisição inválida")
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := e.cliente.Do(req)
	if err != nil {
		return errors.New("Expo indisponível")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("Expo HTTP %d", resp.StatusCode)
	}
	if json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(dst) != nil {
		return errors.New("resposta Expo inválida")
	}
	return nil
}
func (e *expo) Enviar(ctx context.Context, token string, id int64) (string, string, error) {
	var r struct {
		Data resposta `json:"data"`
	}
	body := map[string]any{"to": token, "title": "Novo aviso", "body": "Você tem um novo aviso.", "data": map[string]int64{"id": id}}
	if err := e.post(ctx, "send", body, &r); err != nil {
		return "", "", err
	}
	if r.Data.Status == "error" {
		return "", r.Data.Details.Error, errors.New("ticket recusado")
	}
	if r.Data.Status != "ok" || r.Data.ID == "" {
		return "", "", errors.New("ticket inválido")
	}
	return r.Data.ID, "", nil
}
func (e *expo) Recibo(ctx context.Context, id string) (string, error) {
	var r struct {
		Data map[string]resposta `json:"data"`
	}
	if err := e.post(ctx, "getReceipts", map[string][]string{"ids": {id}}, &r); err != nil {
		return "", err
	}
	d, ok := r.Data[id]
	if !ok {
		return "", errors.New("recibo indisponível")
	}
	if d.Status == "ok" {
		return "", nil
	}
	if d.Status == "error" {
		return d.Details.Error, errors.New("recibo recusado")
	}
	return "", errors.New("recibo inválido")
}

const inserirAvisos = `INSERT INTO avisos(academia_id,usuario_id,origem,referencia,titulo,mensagem,tipo)
    SELECT e.academia_id,e.usuario_id,e.origem,e.referencia,e.titulo,e.mensagem,e.tipo
    FROM eventos_avisos e
    WHERE NOT EXISTS (SELECT 1 FROM avisos a WHERE (a.academia_id,a.usuario_id,a.origem,a.referencia)
        =(e.academia_id,e.usuario_id,e.origem,e.referencia))
    ORDER BY e.academia_id,e.usuario_id,e.origem,e.referencia
    ON CONFLICT(academia_id,usuario_id,origem,referencia) DO NOTHING`

// AtualizarCaixa disponibiliza os avisos no app e no painel mesmo sem o serviço de push.
func AtualizarCaixa(ctx context.Context, db *sql.DB) (int, error) {
	resultado, err := db.ExecContext(ctx, inserirAvisos)
	if err != nil {
		return 0, err
	}
	n, err := resultado.RowsAffected()
	return int(n), err
}

// Preparar materializa eventos e cria uma entrega única por geração do dispositivo.
func Preparar(ctx context.Context, db *sql.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(ctx, inserirAvisos)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO entregas_avisos(aviso_id,dispositivo_id,geracao)
        SELECT a.id,d.id,d.geracao FROM avisos a
        JOIN dispositivos_avisos d ON (d.academia_id,d.usuario_id)=(a.academia_id,a.usuario_id) AND d.ativo
        JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
        LEFT JOIN perfis_sociais p ON (p.academia_id,p.usuario_id)=(a.academia_id,a.usuario_id)
        WHERE a.lido_em IS NULL AND a.limpo_em IS NULL AND a.criado_em>=d.cadastrado_em
          AND COALESCE(p.preferencias->>'notifications','true')='true'
        ON CONFLICT DO NOTHING`)
	if err != nil {
		return err
	}
	return tx.Commit()
}

// ProcessarUma mantém o bloqueio do dispositivo durante a chamada, serializando transferências.
// O envio pode ser repetido se o processo cair depois da aceitação e antes do commit.
func ProcessarUma(ctx context.Context, db *sql.DB, t Transporte) (bool, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	var avisoID, dispositivoID, geracao int64
	var tentativas int
	var ticket sql.NullString
	err = tx.QueryRowContext(ctx, `SELECT aviso_id,dispositivo_id,geracao,tentativas,ticket
        FROM entregas_avisos WHERE estado IN ('pendente','recibo') AND disponivel_em<=clock_timestamp()
        ORDER BY disponivel_em,aviso_id FOR UPDATE SKIP LOCKED LIMIT 1`).
		Scan(&avisoID, &dispositivoID, &geracao, &tentativas, &ticket)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	var token string
	var valido bool
	err = tx.QueryRowContext(ctx, `SELECT d.token, d.ativo AND d.geracao=$3
        AND (d.academia_id,d.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
        AND a.lido_em IS NULL AND a.limpo_em IS NULL
        AND COALESCE(p.preferencias->>'notifications','true')='true'
        AND ((a.origem='manual' AND EXISTS(SELECT 1 FROM comunicados c WHERE c.academia_id=a.academia_id AND c.id=a.comunicado_id AND c.cancelado_em IS NULL))
          OR EXISTS(SELECT 1 FROM interacoes_avisos i WHERE (i.academia_id,i.usuario_id,i.origem,i.referencia)=(a.academia_id,a.usuario_id,a.origem,a.referencia))
          OR EXISTS(SELECT 1 FROM eventos_avisos e WHERE (e.academia_id,e.usuario_id,e.origem,e.referencia)=(a.academia_id,a.usuario_id,a.origem,a.referencia)))
        FROM dispositivos_avisos d JOIN avisos a ON a.id=$1
        JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id)
        LEFT JOIN perfis_sociais p ON (p.academia_id,p.usuario_id)=(a.academia_id,a.usuario_id)
        WHERE d.id=$2 FOR UPDATE OF d FOR SHARE OF v,a`, avisoID, dispositivoID, geracao).Scan(&token, &valido)
	if err != nil {
		return false, err
	}
	estado := "suprimido"
	var novoTicket any
	espera := time.Duration(0)
	if valido {
		decisao := entregar(ctx, t, token, avisoID, ticket, tentativas)
		estado, novoTicket, espera, tentativas = decisao.estado, decisao.ticket, decisao.espera, decisao.tentativas
		if decisao.invalido {
			_, e := tx.ExecContext(ctx, `UPDATE dispositivos_avisos SET ativo=false,geracao=geracao+1 WHERE id=$1 AND geracao=$2`, dispositivoID, geracao)
			if e != nil {
				return false, e
			}
		}
	}
	_, err = tx.ExecContext(ctx, `UPDATE entregas_avisos SET estado=$4,tentativas=$5,ticket=$6,
        disponivel_em=clock_timestamp()+($7::bigint * interval '1 second')
        WHERE aviso_id=$1 AND dispositivo_id=$2 AND geracao=$3`, avisoID, dispositivoID, geracao, estado, tentativas, novoTicket, int64(espera.Seconds()))
	if err != nil {
		return false, err
	}
	return true, tx.Commit()
}

type decisaoEntrega struct {
	estado     string
	ticket     any
	espera     time.Duration
	tentativas int
	invalido   bool
}

func entregar(ctx context.Context, t Transporte, token string, avisoID int64, ticket sql.NullString, tentativas int) decisaoEntrega {
	d := decisaoEntrega{tentativas: tentativas + 1}
	var codigo string
	var err error
	if ticket.Valid {
		codigo, err = t.Recibo(ctx, ticket.String)
		d.ticket = ticket.String
	} else {
		var id string
		id, codigo, err = t.Enviar(ctx, token, avisoID)
		if err == nil && id != "" {
			d.ticket = id
		}
	}
	switch {
	case codigo == "DeviceNotRegistered":
		d.estado, d.invalido = "falhou", true
	case err != nil:
		d.estado = "pendente"
		if ticket.Valid {
			d.estado = "recibo"
		}
		if d.tentativas >= 5 {
			d.estado = "falhou"
		} else {
			d.espera = time.Duration(1<<d.tentativas) * time.Minute
		}
	case ticket.Valid:
		d.estado = "concluido"
	case d.ticket != nil:
		d.estado, d.espera, d.tentativas = "recibo", 15*time.Minute, 0
	default:
		d.estado = "falhou"
	}
	return d
}
