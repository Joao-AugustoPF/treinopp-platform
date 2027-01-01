package whatsapp

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

func assinaturaValida(secret, assinatura string, corpo []byte) bool {
	if secret == "" || !strings.HasPrefix(assinatura, "sha256=") || len(assinatura) != 71 {
		return false
	}
	recebida, err := hex.DecodeString(strings.TrimPrefix(assinatura, "sha256="))
	if err != nil {
		return false
	}
	h := hmac.New(sha256.New, []byte(secret))
	_, _ = h.Write(corpo)
	return hmac.Equal(h.Sum(nil), recebida)
}

func (s *Servico) desafio(w http.ResponseWriter, r *http.Request) {
	if s.verifyToken == "" {
		responder(w, errIndisponivel)
		return
	}
	q := r.URL.Query()
	modo, token, desafio := q["hub.mode"], q["hub.verify_token"], q["hub.challenge"]
	if len(modo) != 1 || modo[0] != "subscribe" || len(token) != 1 ||
		!hmac.Equal([]byte(token[0]), []byte(s.verifyToken)) || len(desafio) != 1 ||
		len(desafio[0]) < 1 || len(desafio[0]) > 1024 {
		responder(w, errAssinatura)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	_, _ = io.WriteString(w, desafio[0])
}

type mensagemMeta struct {
	ID        string `json:"id"`
	From      string `json:"from"`
	Timestamp string `json:"timestamp"`
	Type      string `json:"type"`
	Text      struct {
		Body string `json:"body"`
	} `json:"text"`
}

type statusMeta struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

type mudancaMeta struct {
	Field string `json:"field"`
	Value struct {
		Metadata struct {
			Numero string `json:"phone_number_id"`
		} `json:"metadata"`
		Messages []mensagemMeta `json:"messages"`
		Statuses []statusMeta   `json:"statuses"`
	} `json:"value"`
}

type eventoMeta struct {
	Object string `json:"object"`
	Entry  []struct {
		ID      string        `json:"id"`
		Changes []mudancaMeta `json:"changes"`
	} `json:"entry"`
}

func (s *Servico) receber(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if s.appSecret == "" {
		responder(w, errIndisponivel)
		return
	}
	corpo, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		responder(w, errDados)
		return
	}
	if !assinaturaValida(s.appSecret, r.Header.Get("X-Hub-Signature-256"), corpo) {
		responder(w, errAssinatura)
		return
	}
	var evento eventoMeta
	if json.Unmarshal(corpo, &evento) != nil || evento.Object != "whatsapp_business_account" || evento.Entry == nil {
		responder(w, errDados)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 9*time.Second)
	defer cancel()
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	for _, entrada := range evento.Entry {
		if !idMeta.MatchString(entrada.ID) {
			continue
		}
		for _, mudanca := range entrada.Changes {
			numero := mudanca.Value.Metadata.Numero
			if mudanca.Field != "messages" || !idMeta.MatchString(numero) {
				continue
			}
			var academia, canalID int64
			err = tx.QueryRowContext(ctx, `SELECT academia_id,id FROM wa_canais
                WHERE waba_id=$1 AND phone_number_id=$2 AND ativo FOR SHARE`, entrada.ID, numero).Scan(&academia, &canalID)
			if errors.Is(err, sql.ErrNoRows) {
				continue
			}
			if err != nil {
				responder(w, err)
				return
			}
			for _, m := range mudanca.Value.Messages {
				if err = registrarEntrada(ctx, tx, academia, canalID, m); err != nil {
					responder(w, err)
					return
				}
			}
			for _, status := range mudanca.Value.Statuses {
				if err = registrarStatus(ctx, tx, academia, canalID, status); err != nil {
					responder(w, err)
					return
				}
			}
		}
	}
	if err = tx.Commit(); err != nil {
		responder(w, err)
		return
	}
	web.JSON(w, 200, struct {
		Recebido bool `json:"recebido"`
	}{true})
}

func conteudoEntrada(m mensagemMeta) (string, string) {
	switch m.Type {
	case "text":
		texto := strings.ReplaceAll(m.Text.Body, "\x00", "")
		if utf8.RuneCountInString(texto) > 4096 {
			texto = string([]rune(texto)[:4096])
		}
		if !textoValido(texto) {
			return "", ""
		}
		return "texto", texto
	case "image":
		return "imagem", "Imagem recebida"
	case "audio":
		return "audio", "Áudio recebido"
	case "video":
		return "video", "Vídeo recebido"
	case "document":
		return "documento", "Documento recebido"
	default:
		return "outro", "Mensagem de outro tipo recebida"
	}
}

func registrarEntrada(ctx context.Context, tx *sql.Tx, academia, canalID int64, m mensagemMeta) error {
	telefone := normalizarTelefone(m.From)
	ts, err := strconv.ParseInt(m.Timestamp, 10, 64)
	if !idMensagem(m.ID) || telefone == "" || err != nil || ts < 1 || ts > time.Now().Add(5*time.Minute).Unix() {
		return nil
	}
	tipo, conteudo := conteudoEntrada(m)
	if tipo == "" {
		return nil
	}
	ocorrido := time.Unix(ts, 0).UTC()
	// Distribuição, ações e entradas usam o mesmo bloqueio por espaço.
	if err = travarDistribuicaoWhatsApp(ctx, tx, academia); err != nil {
		return err
	}
	// Uma mensagem já recebida não altera a conversa nem o consentimento.
	var existe bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_mensagens
        WHERE academia_id=$1 AND canal_id=$2 AND provedor_id=$3)`, academia, canalID, m.ID).Scan(&existe)
	if err != nil || existe {
		return err
	}
	var aluno sql.NullInt64
	err = tx.QueryRowContext(ctx, `SELECT max(aluno_id) FROM wa_contatos WHERE academia_id=$1 AND telefone=$2`, academia, telefone).Scan(&aluno)
	if err != nil {
		return err
	}
	conversa, err := conversaDoContato(ctx, tx, academia, canalID, telefone, aluno)
	if err != nil {
		return err
	}
	var estado string
	var responsavel sql.NullInt64
	err = tx.QueryRowContext(ctx, `SELECT estado,responsavel_id FROM wa_conversas WHERE academia_id=$1 AND id=$2`, academia, conversa).Scan(&estado, &responsavel)
	if err != nil {
		return err
	}
	if aluno.Valid && tipo == "texto" {
		reservada, err := receberTriagem(ctx, tx, academia, conversa, aluno.Int64, conteudo)
		if err != nil {
			return err
		}
		if reservada {
			tipo, conteudo = "outro", "Triagem de treino · resposta privada"
		}
	}
	result, err := tx.ExecContext(ctx, `INSERT INTO wa_mensagens(academia_id,conversa_id,canal_id,provedor_id,direcao,tipo,conteudo,estado,ocorrida_em)
        VALUES ($1,$2,$3,$4,'entrada',$5,$6,'recebida',$7) ON CONFLICT (academia_id,canal_id,provedor_id) DO NOTHING`,
		academia, conversa, canalID, m.ID, tipo, conteudo, ocorrido)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil || n == 0 {
		return err
	}
	atualizada, err := tx.ExecContext(ctx, `UPDATE wa_conversas SET ultima_entrada=$3,
        estado=CASE WHEN encerrada_em IS NULL OR $3>encerrada_em THEN 'aberta' ELSE estado END,
        encerrada_em=CASE WHEN encerrada_em IS NULL OR $3>encerrada_em THEN NULL ELSE encerrada_em END
        WHERE academia_id=$1 AND id=$2 AND (ultima_entrada IS NULL OR $3>ultima_entrada)`, academia, conversa, ocorrido)
	if err != nil {
		return err
	}
	alteradas, err := atualizada.RowsAffected()
	if err != nil {
		return err
	}
	if alteradas > 0 {
		var aberta bool
		if err = tx.QueryRowContext(ctx, `SELECT estado='aberta' FROM wa_conversas WHERE academia_id=$1 AND id=$2`,
			academia, conversa).Scan(&aberta); err != nil {
			return err
		}
		if aberta {
			if err = atribuirConversa(ctx, tx, academia, conversa, ponteiroWhatsApp(aluno), ponteiroWhatsApp(responsavel), estado == "encerrada"); err != nil {
				return err
			}
		}
	}
	palavra := strings.ToUpper(strings.TrimSpace(conteudo))
	if tipo == "texto" && (palavra == "SAIR" || palavra == "PARAR") {
		_, err = tx.ExecContext(ctx, `INSERT INTO wa_opt_out(academia_id,canal_id,telefone,ocorrido_em) VALUES ($1,$2,$3,$4)
            ON CONFLICT (academia_id,canal_id,telefone) DO UPDATE SET ocorrido_em=greatest(wa_opt_out.ocorrido_em,EXCLUDED.ocorrido_em)`,
			academia, canalID, telefone, ocorrido)
		if err == nil {
			_, err = tx.ExecContext(ctx, `DELETE FROM wa_memorias mem USING wa_conversas c WHERE c.academia_id=$1 AND c.id=$2 AND mem.academia_id=c.academia_id AND mem.aluno_id=c.aluno_id`, academia, conversa)
		}
	} else if tipo == "texto" && ocorrido.After(time.Now().Add(-15*time.Minute)) {
		return receberAgente(ctx, tx, academia, conversa, m.ID, conteudo)
	}
	return err
}

func prioridade(estado string) int {
	switch estado {
	case "enviada":
		return 1
	case "falha":
		return 2
	case "entregue":
		return 3
	case "lida":
		return 4
	}
	return 0
}

func travarStatus(ctx context.Context, tx *sql.Tx, academia, canal int64, id string) error {
	_, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('wa-status:'||$1::bigint::text||':'||$2::bigint::text||':'||$3,0))`,
		academia, canal, id)
	return err
}

func registrarStatus(ctx context.Context, tx *sql.Tx, academia, canal int64, m statusMeta) error {
	estados := map[string]string{"sent": "enviada", "delivered": "entregue", "read": "lida", "failed": "falha"}
	estado := estados[m.Status]
	if !idMensagem(m.ID) || estado == "" {
		return nil
	}
	if err := travarStatus(ctx, tx, academia, canal, m.ID); err != nil {
		return err
	}
	var anterior string
	err := tx.QueryRowContext(ctx, `SELECT estado FROM wa_statuses WHERE academia_id=$1 AND canal_id=$2 AND provedor_id=$3`,
		academia, canal, m.ID).Scan(&anterior)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if prioridade(estado) > prioridade(anterior) {
		_, err = tx.ExecContext(ctx, `INSERT INTO wa_statuses(academia_id,canal_id,provedor_id,estado) VALUES ($1,$2,$3,$4)
            ON CONFLICT (academia_id,canal_id,provedor_id) DO UPDATE SET estado=EXCLUDED.estado`, academia, canal, m.ID, estado)
		if err != nil {
			return err
		}
	}
	return aplicarStatusPendente(ctx, tx, academia, canal, m.ID)
}

func aplicarStatusPendente(ctx context.Context, tx *sql.Tx, academia, canal int64, id string) error {
	if id == "" {
		return nil
	}
	if err := travarStatus(ctx, tx, academia, canal, id); err != nil {
		return err
	}
	var estado string
	err := tx.QueryRowContext(ctx, `SELECT estado FROM wa_statuses WHERE academia_id=$1 AND canal_id=$2 AND provedor_id=$3`,
		academia, canal, id).Scan(&estado)
	if errors.Is(err, sql.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `UPDATE wa_mensagens SET estado=$4,atualizada_em=clock_timestamp()
        WHERE academia_id=$1 AND canal_id=$2 AND provedor_id=$3 AND direcao='saida'
        AND (CASE estado WHEN 'enviada' THEN 1 WHEN 'falha' THEN 2 WHEN 'entregue' THEN 3 WHEN 'lida' THEN 4 ELSE 0 END)
          < (CASE $4::text WHEN 'enviada' THEN 1 WHEN 'falha' THEN 2 WHEN 'entregue' THEN 3 WHEN 'lida' THEN 4 ELSE 0 END)`,
		academia, canal, id, estado)
	return err
}
