package whatsapp

import (
	"bytes"
	"context"
	"crypto/hmac"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"treinopp/backend/internal/web"
)

type chaveEvolution struct {
	ID           string `json:"id"`
	RemoteJid    string `json:"remoteJid"`
	RemoteJidAlt string `json:"remoteJidAlt"`
	FromMe       *bool  `json:"fromMe"`
}

type conteudoEvolution struct {
	Conversation string `json:"conversation"`
	Extended     struct {
		Text string `json:"text"`
	} `json:"extendedTextMessage"`
	Image     *json.RawMessage `json:"imageMessage"`
	Audio     *json.RawMessage `json:"audioMessage"`
	Video     *json.RawMessage `json:"videoMessage"`
	Document  *json.RawMessage `json:"documentMessage"`
	Ephemeral *struct {
		Message *conteudoEvolution `json:"message"`
	} `json:"ephemeralMessage"`
}

type eventoMensagemEvolution struct {
	Key       chaveEvolution       `json:"key"`
	Timestamp json.RawMessage      `json:"messageTimestamp"`
	Message   conteudoEvolution    `json:"message"`
	Update    atualizacaoEvolution `json:"update"`
	Status    json.RawMessage      `json:"status"`
	Ack       json.RawMessage      `json:"ack"`
	ID        string               `json:"id"`
	Data      *struct {
		Key    chaveEvolution       `json:"key"`
		Update atualizacaoEvolution `json:"update"`
		Status json.RawMessage      `json:"status"`
		Ack    json.RawMessage      `json:"ack"`
	} `json:"data"`
}

type atualizacaoEvolution struct {
	Status        json.RawMessage `json:"status"`
	MessageStatus json.RawMessage `json:"messageStatus"`
	Ack           json.RawMessage `json:"ack"`
}

func entradaEvolution(m eventoMensagemEvolution) (mensagemMeta, bool) {
	var entrada mensagemMeta
	if m.Key.FromMe == nil || *m.Key.FromMe || !idMensagem(m.Key.ID) {
		return entrada, false
	}
	telefone := telefoneEvolution(m.Key.RemoteJid)
	if telefone == "" && strings.HasSuffix(m.Key.RemoteJid, "@lid") {
		telefone = telefoneEvolution(m.Key.RemoteJidAlt)
	}
	if telefone == "" {
		return entrada, false
	}
	// A mensagem pode estar encapsulada uma vez em ephemeralMessage.
	conteudo := m.Message
	if conteudo.Ephemeral != nil && conteudo.Ephemeral.Message != nil {
		conteudo = *conteudo.Ephemeral.Message
	}
	entrada.ID, entrada.From = m.Key.ID, telefone
	var ts int64
	if json.Unmarshal(m.Timestamp, &ts) != nil {
		var valor string
		if json.Unmarshal(m.Timestamp, &valor) == nil {
			ts, _ = strconv.ParseInt(valor, 10, 64)
		} else {
			var longo struct {
				Low  int32 `json:"low"`
				High int32 `json:"high"`
			}
			if json.Unmarshal(m.Timestamp, &longo) == nil && longo.High == 0 && longo.Low > 0 {
				ts = int64(longo.Low)
			}
		}
	}
	if ts > 1000000000000 {
		ts /= 1000
	}
	if ts < 1 || ts > time.Now().Add(5*time.Minute).Unix() {
		return entrada, false
	}
	entrada.Timestamp = strconv.FormatInt(ts, 10)
	switch {
	case conteudo.Conversation != "" || conteudo.Extended.Text != "":
		entrada.Type = "text"
		entrada.Text.Body = conteudo.Conversation
		if entrada.Text.Body == "" {
			entrada.Text.Body = conteudo.Extended.Text
		}
	case conteudo.Image != nil:
		entrada.Type = "image"
	case conteudo.Audio != nil:
		entrada.Type = "audio"
	case conteudo.Video != nil:
		entrada.Type = "video"
	case conteudo.Document != nil:
		entrada.Type = "document"
	default:
		return entrada, false
	}
	return entrada, true
}

func mensagensEvolution(dados json.RawMessage) ([]eventoMensagemEvolution, error) {
	var lista []eventoMensagemEvolution
	if len(dados) == 0 {
		return nil, errDados
	}
	if dados[0] == '[' {
		if json.Unmarshal(dados, &lista) != nil {
			return nil, errDados
		}
		return lista, nil
	}
	var lote struct {
		Messages json.RawMessage `json:"messages"`
	}
	if json.Unmarshal(dados, &lote) != nil {
		return nil, errDados
	}
	if len(lote.Messages) > 0 {
		return mensagensEvolution(lote.Messages)
	}
	var item eventoMensagemEvolution
	if json.Unmarshal(dados, &item) != nil {
		return nil, errDados
	}
	return []eventoMensagemEvolution{item}, nil
}

func statusEvolution(m eventoMensagemEvolution) string {
	opcoes := []json.RawMessage{m.Update.Status, m.Update.MessageStatus, m.Update.Ack, m.Status, m.Ack}
	if m.Data != nil {
		opcoes = append(opcoes, m.Data.Update.Status, m.Data.Update.MessageStatus, m.Data.Update.Ack, m.Data.Status, m.Data.Ack)
	}
	var dado json.RawMessage
	for _, opcao := range opcoes {
		if len(opcao) > 0 && string(opcao) != "null" {
			dado = opcao
			break
		}
	}
	var texto string
	if json.Unmarshal(dado, &texto) != nil {
		var numero int
		if json.Unmarshal(dado, &numero) != nil {
			return ""
		}
		texto = strconv.Itoa(numero)
	}
	switch strings.ToUpper(texto) {
	case "2", "SERVER_ACK", "SENT":
		return "sent"
	case "3", "DELIVERY_ACK", "DELIVERED":
		return "delivered"
	case "4", "5", "READ", "PLAYED":
		return "read"
	case "0", "ERROR", "FAILED":
		return "failed"
	}
	return ""
}

func (s *Servico) receberEvolution(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if !s.disponivelEvolution() {
		responder(w, errIndisponivel)
		return
	}
	academia, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || academia < 1 || strconv.FormatInt(academia, 10) != r.PathValue("id") {
		responder(w, errAssinatura)
		return
	}
	corpo, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		responder(w, errDados)
		return
	}
	var evento struct {
		Event    string          `json:"event"`
		Instance string          `json:"instance"`
		Data     json.RawMessage `json:"data"`
	}
	if json.Unmarshal(corpo, &evento) != nil || !nomeInstancia.MatchString(evento.Instance) {
		responder(w, errAssinatura)
		return
	}
	segredos := r.Header.Values("X-Treinopp-Evolution-Secret")
	if len(segredos) != 1 || !hmac.Equal([]byte(segredos[0]), []byte(s.segredoEvolution(academia, evento.Instance))) {
		responder(w, errAssinatura)
		return
	}
	ctx, cancelar := context.WithTimeout(r.Context(), 9*time.Second)
	defer cancelar()
	tipo := strings.ReplaceAll(strings.ToLower(evento.Event), "_", ".")
	if tipo == "connection.update" {
		_, err = s.sincronizarEvolution(ctx, db, academia, evento.Instance, false)
		if errors.Is(err, errVinculoEvolution) {
			responder(w, errAssinatura)
			return
		}
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, map[string]bool{"recebido": true})
		return
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	var canalID int64
	err = tx.QueryRowContext(ctx, `SELECT id FROM wa_canais WHERE academia_id=$1 AND provedor='evolution'
		AND evolution_instancia=$2 AND ativo AND evolution_estado='conectado' FOR SHARE`, academia, evento.Instance).Scan(&canalID)
	if errors.Is(err, sql.ErrNoRows) {
		responder(w, errAssinatura)
		return
	}
	if err != nil {
		responder(w, err)
		return
	}
	if tipo == "messages.upsert" || tipo == "messages.update" {
		mensagens, err := mensagensEvolution(bytes.TrimSpace(evento.Data))
		if err != nil {
			responder(w, err)
			return
		}
		for _, m := range mensagens {
			if tipo == "messages.upsert" {
				if entrada, ok := entradaEvolution(m); ok {
					err = registrarEntrada(ctx, tx, academia, canalID, entrada)
				}
			} else if m.Key.FromMe == nil || *m.Key.FromMe {
				id := m.Key.ID
				if id == "" && m.Data != nil {
					if m.Data.Key.FromMe != nil && !*m.Data.Key.FromMe {
						continue
					}
					id = m.Data.Key.ID
				}
				if id == "" {
					id = m.ID
				}
				err = registrarStatus(ctx, tx, academia, canalID, statusMeta{ID: id, Status: statusEvolution(m)})
			}
			if err != nil {
				responder(w, err)
				return
			}
		}
	}
	if err = tx.Commit(); err != nil {
		responder(w, err)
		return
	}
	web.JSON(w, 200, map[string]bool{"recebido": true})
}
