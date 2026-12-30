package mercadopago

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

	"treinopp/backend/internal/web"
)

func assinaturaValida(secret, id, requestID, signature string, agora time.Time) bool {
	if secret == "" || !idRecurso(id) || len(requestID) == 0 || len(requestID) > 128 {
		return false
	}
	for _, c := range requestID {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-' || c == '_') {
			return false
		}
	}
	campos := map[string]string{}
	for _, parte := range strings.Split(signature, ",") {
		k, v, ok := strings.Cut(strings.TrimSpace(parte), "=")
		k = strings.TrimSpace(k)
		v = strings.TrimSpace(v)
		if !ok || (k != "ts" && k != "v1") || campos[k] != "" {
			return false
		}
		campos[k] = v
	}
	ts := campos["ts"]
	if len(ts) != 10 && len(ts) != 13 {
		return false
	}
	n, err := strconv.ParseInt(ts, 10, 64)
	if err != nil {
		return false
	}
	if len(ts) == 10 {
		n *= 1000
	}
	delta := agora.Sub(time.UnixMilli(n))
	// A janela permite reentregas; a transação também garante idempotência.
	if delta < -5*time.Minute || delta > 24*time.Hour {
		return false
	}
	provided, err := hex.DecodeString(campos["v1"])
	if err != nil || len(provided) != sha256.Size {
		return false
	}
	h := hmac.New(sha256.New, []byte(secret))
	_, _ = io.WriteString(h, "id:"+strings.ToLower(id)+";request-id:"+requestID+";ts:"+ts+";")
	return hmac.Equal(h.Sum(nil), provided)
}

type pagamentoMP struct {
	ID        identificador `json:"id"`
	Collector identificador `json:"collector_id"`
	Reference string        `json:"external_reference"`
	Live      *bool         `json:"live_mode"`
	Currency  string        `json:"currency_id"`
	Amount    json.Number   `json:"transaction_amount"`
	Refunded  json.Number   `json:"transaction_amount_refunded"`
	Status    string        `json:"status"`
	Method    string        `json:"payment_method_id"`
	Type      string        `json:"payment_type_id"`
}

func centavos(n json.Number) (int64, bool) {
	if len(n) == 0 || len(n) > 22 {
		return 0, false
	}
	inteiro, frac, _ := strings.Cut(string(n), ".")
	if len(inteiro) == 0 || len(frac) > 8 {
		return 0, false
	}
	for _, c := range inteiro + frac {
		if c < '0' || c > '9' {
			return 0, false
		}
	}
	for len(frac) < 2 {
		frac += "0"
	}
	if len(frac) > 2 && strings.Trim(frac[2:], "0") != "" {
		return 0, false
	}
	valor, err := strconv.ParseInt(inteiro+frac[:2], 10, 64)
	return valor, err == nil
}

func forma(p pagamentoMP) string {
	if p.Method == "pix" && p.Type == "bank_transfer" {
		return "pix"
	}
	if p.Method != "" && p.Type == "credit_card" {
		return "cartao_credito"
	}
	if p.Method != "" && p.Type == "debit_card" {
		return "cartao_debito"
	}
	return ""
}

func evento(ctx context.Context, tx *sql.Tx, academia, checkout int64, id, status, resultado, detalhe string) error {
	_, err := tx.ExecContext(ctx, `INSERT INTO mp_eventos(academia_id,checkout_id,pagamento_externo,situacao,resultado,detalhe)
		VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(checkout_id,pagamento_externo,situacao,resultado,detalhe)
		DO UPDATE SET ocorrencias=mp_eventos.ocorrencias+1,ultimo_em=clock_timestamp()`, academia, checkout, id, status, resultado, detalhe)
	return err
}

func (s *Service) conciliar(ctx context.Context, db *sql.DB, academia int64, vendedor, id string, p pagamentoMP, contestacao bool) error {
	// A referência vem da consulta autenticada ao provedor, nunca do corpo da notificação.
	if len(p.Reference) > 100 || p.Reference == "" {
		return errConflito
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var checkout, mensal, valor int64
	var seller, modo string
	err = tx.QueryRowContext(ctx, `SELECT id,mensalidade_id,vendedor_id,modo,valor_centavos FROM mp_checkouts
		WHERE academia_id=$1 AND referencia=$2`, academia, p.Reference).Scan(&checkout, &mensal, &seller, &modo, &valor)
	if errors.Is(err, sql.ErrNoRows) {
		return errConflito
	}
	if err != nil {
		return err
	}
	var locked int64
	err = tx.QueryRowContext(ctx, `SELECT id FROM mensalidades WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, mensal).Scan(&locked)
	if err != nil {
		return err
	}
	status := p.Status
	switch status {
	case "approved", "pending", "in_process", "authorized", "rejected", "cancelled", "refunded", "charged_back", "in_mediation":
	default:
		status = "desconhecido"
	}
	resultado, detalhe := "registrado", "sem_baixa"
	amount, amountOK := centavos(p.Amount)
	refunded, refundOK := int64(0), true
	if p.Refunded != "" {
		refunded, refundOK = centavos(p.Refunded)
	}
	method := forma(p)
	if string(p.ID) != id || string(p.Collector) != vendedor || seller != vendedor || p.Live == nil ||
		*p.Live != (modo == "live") || modo != s.config.Mode || p.Currency != "BRL" || !amountOK || amount != valor ||
		!refundOK || refunded > valor || method == "" || status == "desconhecido" {
		resultado, detalhe = "conflito", "dados_do_provedor"
	} else if contestacao || status == "in_mediation" {
		resultado, detalhe = "conflito", "contestacao"
	} else if status == "refunded" && p.Refunded != "" && refunded != valor {
		resultado, detalhe = "conflito", "estorno_parcial"
	} else if refunded > 0 && status != "refunded" && status != "charged_back" {
		resultado, detalhe = "conflito", "estorno_parcial"
	} else if status == "approved" || status == "refunded" || status == "charged_back" {
		// O marcador persiste mesmo quando o estorno chega antes da aprovação.
		// Todas as alterações deste pagamento ocorrem sob o bloqueio da mensalidade.
		if status == "refunded" || status == "charged_back" {
			_, err = tx.ExecContext(ctx, `INSERT INTO mp_terminais(academia_id,checkout_id,modo,vendedor_id,pagamento_externo,situacao)
				VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(modo,vendedor_id,pagamento_externo) DO NOTHING`, academia, checkout, modo, vendedor, id, status)
			if err != nil {
				return err
			}
		}
		var terminalCheckout sql.NullInt64
		err = tx.QueryRowContext(ctx, `SELECT checkout_id FROM mp_terminais WHERE modo=$1 AND vendedor_id=$2
			AND pagamento_externo=$3`, modo, vendedor, id).Scan(&terminalCheckout)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return err
		}
		if terminalCheckout.Valid && terminalCheckout.Int64 != checkout {
			resultado, detalhe = "conflito", "referencia_de_pagamento"
		} else if terminalCheckout.Valid && status == "approved" {
			resultado, detalhe = "conflito", "pagamento_ja_estornado"
		} else {
			var existente sql.NullInt64
			var ativo bool
			var mensalExistente int64
			var formaExistente string
			err = tx.QueryRowContext(ctx, `SELECT id,estornado_em IS NULL,mensalidade_id,forma FROM pagamentos WHERE academia_id=$1
			AND origem='online' AND provedor='mercado_pago' AND conta_externa=$2 AND referencia_externa=$3`, academia, vendedor, id).
				Scan(&existente, &ativo, &mensalExistente, &formaExistente)
			if err != nil && !errors.Is(err, sql.ErrNoRows) {
				return err
			}
			if existente.Valid && (mensalExistente != mensal || formaExistente != method) {
				resultado, detalhe = "conflito", "referencia_de_pagamento"
			} else if status == "approved" {
				if existente.Valid && ativo {
					resultado, detalhe = "baixado", "confirmado"
				} else if existente.Valid {
					resultado, detalhe = "conflito", "pagamento_ja_estornado"
				} else {
					var ocupado bool
					if err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM pagamentos WHERE academia_id=$1
					AND mensalidade_id=$2 AND estornado_em IS NULL)`, academia, mensal).Scan(&ocupado); err != nil {
						return err
					}
					if ocupado {
						resultado, detalhe = "conflito", "baixa_ativa"
					} else {
						_, err = tx.ExecContext(ctx, `INSERT INTO pagamentos(academia_id,mensalidade_id,forma,origem,provedor,conta_externa,referencia_externa)
						VALUES($1,$2,$3,'online','mercado_pago',$4,$5)`, academia, mensal, method, vendedor, id)
						if err != nil {
							return err
						}
						resultado, detalhe = "baixado", "confirmado"
					}
				}
			} else if !existente.Valid {
				resultado, detalhe = "conflito", "estorno_sem_baixa"
			} else {
				if ativo {
					motivo := "Estorno confirmado pelo Mercado Pago"
					if status == "charged_back" {
						motivo = "Contestação confirmada pelo Mercado Pago"
					}
					_, err = tx.ExecContext(ctx, `UPDATE pagamentos SET estornado_em=clock_timestamp(),motivo_estorno=$3
					WHERE academia_id=$1 AND id=$2 AND estornado_em IS NULL`, academia, existente.Int64, motivo)
					if err != nil {
						return err
					}
				}
				resultado, detalhe = "estornado", "estorno_confirmado"
			}
		}
	}
	if err = evento(ctx, tx, academia, checkout, id, status, resultado, detalhe); err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	if resultado == "conflito" {
		return errConflito
	}
	return nil
}

func (s *Service) processarWebhook(ctx context.Context, db *sql.DB, vendedor, id, tipo string) error {
	var academia int64
	err := db.QueryRowContext(ctx, `SELECT academia_id FROM mp_conexoes WHERE vendedor_id=$1
		AND desconectado_em IS NULL AND modo=$2`, vendedor, s.config.Mode).Scan(&academia)
	if errors.Is(err, sql.ErrNoRows) {
		return errConflito
	}
	if err != nil {
		return err
	}
	token, err := s.accessToken(ctx, db, academia, vendedor)
	if err != nil {
		return err
	}
	if tipo == "subscription_preapproval" {
		return s.sincronizarPreapproval(ctx, db, academia, vendedor, token, id)
	}
	if tipo == "subscription_authorized_payment" {
		return s.processarParcela(ctx, db, academia, vendedor, token, id)
	}
	ids := []identificador{identificador(id)}
	contestacao := tipo != "payment"
	if contestacao {
		var c struct {
			ID       identificador   `json:"id"`
			Currency string          `json:"currency"`
			Payments []identificador `json:"payments"`
		}
		if err = s.chamar(ctx, "GET", "/v1/chargebacks/"+id, token, nil, &c, map[string]string{"X-Caller-Id": vendedor}); err != nil {
			return err
		}
		if string(c.ID) != id || c.Currency != "BRL" || len(c.Payments) == 0 || len(c.Payments) > 100 {
			return errConflito
		}
		ids = c.Payments
	}
	var conflito bool
	for _, paymentID := range ids {
		var p pagamentoMP
		if err = s.chamar(ctx, "GET", "/v1/payments/"+string(paymentID), token, nil, &p, nil); err != nil {
			return err
		}
		var recorrente bool
		err = db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM mp_recorrencias
			WHERE academia_id=$1 AND vendedor_id=$2 AND modo=$3 AND referencia=$4)
			OR EXISTS(SELECT 1 FROM mp_recorrencia_parcelas WHERE academia_id=$1 AND vendedor_id=$2
			AND modo=$3 AND pagamento_externo=$5)`,
			academia, vendedor, s.config.Mode, p.Reference, string(paymentID)).Scan(&recorrente)
		if err != nil {
			return err
		}
		if recorrente {
			if contestacao && p.Status != "charged_back" && p.Status != "refunded" {
				err = errConflito
			} else {
				err = s.conciliarParcelaPorPagamento(ctx, db, academia, vendedor, token, string(paymentID), p)
			}
		} else {
			err = s.conciliar(ctx, db, academia, vendedor, string(paymentID), p, contestacao && p.Status != "charged_back" && p.Status != "refunded")
		}
		if errors.Is(err, errConflito) {
			conflito = true
		} else if err != nil {
			return err
		}
	}
	if conflito {
		return errConflito
	}
	return nil
}

func (s *Service) Webhook(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !s.disponivel() {
			responder(w, errIndisponivel)
			return
		}
		ids := r.URL.Query()["data.id"]
		if len(ids) != 1 || !assinaturaValida(s.config.WebhookSecret, ids[0], r.Header.Get("X-Request-Id"), r.Header.Get("X-Signature"), time.Now()) {
			responder(w, errAssinatura)
			return
		}
		var payload struct {
			Type string        `json:"type"`
			User identificador `json:"user_id"`
			Data struct {
				ID recursoID `json:"id"`
			} `json:"data"`
		}
		r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
		dec := json.NewDecoder(r.Body)
		if dec.Decode(&payload) != nil || dec.Decode(new(any)) != io.EOF || string(payload.Data.ID) != ids[0] ||
			!numeroID(string(payload.User)) || (payload.Type != "payment" && payload.Type != "topic_chargebacks_wh" && payload.Type != "chargebacks" &&
			payload.Type != "subscription_preapproval" && payload.Type != "subscription_authorized_payment") ||
			((payload.Type == "payment" || payload.Type == "topic_chargebacks_wh" || payload.Type == "chargebacks") && !numeroID(ids[0])) {
			responder(w, errDados)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 9*time.Second)
		defer cancel()
		if err := s.processarWebhook(ctx, db, string(payload.User), ids[0], payload.Type); err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, struct {
			Recebido bool `json:"recebido"`
		}{true})
	}
}
