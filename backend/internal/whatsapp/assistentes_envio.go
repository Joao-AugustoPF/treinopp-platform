package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/url"
	"os"
	"strings"
	"time"

	"treinopp/backend/internal/arquivos"
)

const separadorVideo = "\nVídeo disponível por 5 minutos · "

type decisao struct {
	Acao  string `json:"acao"`
	Texto string `json:"texto,omitempty"`
}

type envioAssistente struct {
	conversa, aluno         int64
	resposta, origem, chave string
	dados                   dadosAcao
}

// Valida a última entrada, a versão da configuração e o responsável, inclusive
// depois da reserva durável. Uma ação anterior não responde a uma mensagem nova.
func conferirAcao(ctx context.Context, tx *sql.Tx, a, u int64, chave, estado string) (envioAssistente, error) {
	var item envioAssistente
	var raw []byte
	var id int64
	err := tx.QueryRowContext(ctx, `SELECT q.id,q.conversa_id,coalesce(c.aluno_id,0),q.resposta,q.origem,q.chave,q.dados
 FROM wa_acoes_agente q JOIN wa_contexto_assistentes c USING(academia_id,usuario_id,conversa_id,versao,geracao)
 JOIN wa_assistentes p ON p.academia_id=q.academia_id AND p.usuario_id=q.usuario_id
 WHERE q.academia_id=$1 AND q.usuario_id=$2 AND 'agente:'||q.id=$3 AND q.estado=$4 AND c.ativo AND c.pode_responder
 AND (NOT(q.dados ? 'privado') OR c.pode_treinar AND c.consentido)
 AND (NOT(q.dados ? 'marcar' OR q.dados ? 'horarios') OR c.aluno_id IS NULL OR c.consentido)
 AND q.mensagem_id=(SELECT id FROM wa_mensagens WHERE academia_id=q.academia_id AND conversa_id=q.conversa_id AND direcao='entrada' ORDER BY ocorrida_em DESC,id DESC LIMIT 1)
 AND NOT EXISTS(SELECT 1 FROM wa_mensagens m WHERE m.academia_id=q.academia_id AND m.conversa_id=q.conversa_id AND m.direcao='saida' AND m.estado<>'falha'
 AND m.chave IS DISTINCT FROM $3 AND ((q.origem='entrada' AND m.id>q.mensagem_id) OR m.ocorrida_em>q.criada_em))
 FOR SHARE OF p`, a, u, chave, estado).Scan(&id, &item.conversa, &item.aluno, &item.resposta, &item.origem, &item.chave, &raw)
	if errors.Is(err, sql.ErrNoRows) {
		return item, errConflito
	}
	if err != nil {
		return item, err
	}
	if err = json.Unmarshal(raw, &item.dados); err != nil {
		return item, err
	}
	d := item.dados
	if d.Material != "" {
		var material string
		err = tx.QueryRowContext(ctx, `SELECT id FROM ia_materiais WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND versao=$4 AND atendimento AND coalesce(video_id,0)=$5 FOR SHARE`, a, u, d.Material, d.VersaoMaterial, d.Video).Scan(&material)
		if errors.Is(err, sql.ErrNoRows) {
			return item, errConflito
		}
		if err != nil {
			return item, err
		}
	}
	if d.Treino != 0 {
		var treino int64
		err = tx.QueryRowContext(ctx, `SELECT id FROM treinos t WHERE academia_id=$1 AND aluno_id=$2 AND id=$3 AND atualizado_em=$4 AND concluido_em IS NULL
  AND acesso_atividades(t.academia_id,t.aluno_id)='liberado'
  AND ($5::bigint=0 OR EXISTS(SELECT 1 FROM treino_exercicios x WHERE x.academia_id=t.academia_id AND x.treino_id=t.id AND x.video_id=$5))
  AND ($6::int=0 OR EXISTS(SELECT 1 FROM wa_treinos_curtos b WHERE b.academia_id=t.academia_id AND b.treino_id=t.id AND b.versao_treino=t.atualizado_em AND b.minutos=$6)) FOR SHARE`, a, item.aluno, d.Treino, d.VersaoTreino, d.Video, d.Duracao).Scan(&treino)
		if errors.Is(err, sql.ErrNoRows) {
			return item, errConflito
		}
		if err != nil {
			return item, err
		}
	}
	if item.origem != "entrada" {
		var valido bool
		err = tx.QueryRowContext(ctx, proximosContatos+` SELECT EXISTS(SELECT 1 FROM fatos WHERE academia_id=$3 AND usuario_id=$4 AND conversa_id=$5 AND chave=$6)`, time.Now(), id, a, u, item.conversa, item.chave).Scan(&valido)
		if err != nil {
			return item, err
		}
		if !valido {
			return item, errConflito
		}
	}
	return item, nil
}

func validarEnvioAssistente(ctx context.Context, tx *sql.Tx, a, u, c int64, chave, telefone string) error {
	if err := travarContatoAutomacao(ctx, tx, a, telefone); err != nil {
		return err
	}
	envio, err := conferirAcao(ctx, tx, a, u, chave, "enviando")
	if err != nil {
		return err
	}
	if envio.conversa != c {
		return errConflito
	}
	return nil
}

func prepararEnvio(ctx context.Context, db *sql.DB, a, u, id int64, b decisao) (envioAssistente, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return envioAssistente{}, err
	}
	defer tx.Rollback()
	var conversa int64
	err = tx.QueryRowContext(ctx, `SELECT c.id FROM wa_conversas c JOIN wa_acoes_agente q ON q.academia_id=c.academia_id AND q.conversa_id=c.id
 WHERE q.academia_id=$1 AND q.usuario_id=$2 AND q.id=$3 AND c.responsavel_id=$2 FOR UPDATE OF c`, a, u, id).Scan(&conversa)
	if err != nil {
		return envioAssistente{}, err
	}
	switch b.Acao {
	case "resolver", "esquecer":
		if b.Texto != "" {
			return envioAssistente{}, errDados
		}
		if b.Acao == "resolver" {
			err = tx.QueryRowContext(ctx, `UPDATE wa_acoes_agente SET estado='resolvida',resposta='',atualizada_em=clock_timestamp() WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND estado IN ('humano','revisar','falha') RETURNING id`, a, u, id).Scan(&id)
			if errors.Is(err, sql.ErrNoRows) {
				return envioAssistente{}, errConflito
			}
		} else {
			_, err = tx.ExecContext(ctx, `DELETE FROM wa_memorias m USING wa_contexto_assistentes c WHERE c.academia_id=$1 AND c.usuario_id=$2 AND c.conversa_id=$3 AND m.academia_id=c.academia_id AND m.usuario_id=c.usuario_id AND m.aluno_id=c.aluno_id`, a, u, conversa)
		}
		if err != nil {
			return envioAssistente{}, err
		}
		return envioAssistente{}, tx.Commit()
	case "aprovar":
	default:
		return envioAssistente{}, errDados
	}
	item, err := conferirAcao(ctx, tx, a, u, chaveAgente(id), "revisar")
	if err != nil {
		return item, err
	}
	if b.Texto != "" && b.Texto != item.resposta {
		if item.dados.Marcar != nil || item.dados.Horarios != nil || !seguroParaCompartilhar(b.Texto) || len([]rune(b.Texto)) > 3000 {
			return item, errDados
		}
		item.resposta = b.Texto
		item.dados.Convite = false
	}
	if !textoValido(item.resposta) {
		return item, errDados
	}
	if item.dados.Marcar != nil {
		item.dados.Reserva, err = item.dados.Marcar.reservar(ctx, tx, a, u, item.conversa, item.aluno)
		if err != nil {
			return item, err
		}
	}
	raw, err := json.Marshal(item.dados)
	if err != nil {
		return item, err
	}
	err = tx.QueryRowContext(ctx, `UPDATE wa_acoes_agente SET estado='enviando',resposta=$4,dados=$5,atualizada_em=clock_timestamp() WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND estado='revisar' RETURNING id`, a, u, id, item.resposta, raw).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return item, errConflito
	}
	if err != nil {
		return item, err
	}
	if item.dados.Video > 0 {
		origem, err := url.Parse(os.Getenv("TREINOPP_API_URL"))
		if err != nil || origem.Scheme != "https" || origem.Host == "" || origem.User != nil || origem.RawQuery != "" || origem.Fragment != "" || strings.Trim(origem.Path, "/") != "" {
			return item, errIndisponivel
		}
		caminho, err := arquivos.LinkTemporario(ctx, tx, a, item.dados.Video)
		if err != nil {
			return item, err
		}
		item.resposta += separadorVideo + "https://" + origem.Host + caminho
	}
	return item, tx.Commit()
}

func (s *Servico) decidirAcao(ctx context.Context, db *sql.DB, a, u, id int64, b decisao) error {
	item, err := prepararEnvio(ctx, db, a, u, id, b)
	if err != nil || b.Acao != "aprovar" {
		return err
	}
	m, err := s.enviarTextoReservado(ctx, db, a, item.conversa, u, chaveAgente(id), item.resposta, nil)
	estado := "enviada"
	titulo := ""
	if err != nil || m.Estado != "enviada" && m.Estado != "entregue" && m.Estado != "lida" {
		estado = "falha"
		titulo = "Verifique a entrega na conversa"
		if item.dados.Reserva > 0 {
			titulo = "Reserva feita · confira o envio da confirmação"
		}
	}
	persistir, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	_, falha := db.ExecContext(persistir, `UPDATE wa_acoes_agente SET estado=$2,titulo=coalesce(nullif($3,''),titulo),resposta='',atualizada_em=clock_timestamp() WHERE id=$1 AND estado='enviando'`, id, estado, titulo)
	if falha != nil {
		return falha
	}
	if estado == "falha" {
		return errRecusado
	}
	return nil
}
