package mercadopago

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"time"
)

type tentativa struct {
	ID, Academia, Mensalidade, Valor int64
	Referencia, Vendedor, Modo       string
	Expira                           time.Time
	URL                              sql.NullString
	Novo                             bool
}

var errAguardando = errors.New("checkout em preparação")

func mensalidade(ctx context.Context, tx *sql.Tx, academia, id, usuario int64) (int64, error) {
	var valor int64
	var permitido, paga bool
	err := tx.QueryRowContext(ctx, `SELECT m.valor_centavos,
		EXISTS(SELECT 1 FROM papeis_do_vinculo p JOIN vinculos v USING(academia_id,usuario_id)
		 WHERE p.academia_id=$1 AND p.usuario_id=$3 AND v.ativo AND
		 (p.papel IN ('admin','recepcao') OR (p.papel='aluno' AND EXISTS(
		 SELECT 1 FROM alunos a WHERE a.academia_id=$1 AND a.id=m.aluno_id AND a.usuario_id=$3))))
		FROM mensalidades m WHERE m.academia_id=$1 AND m.id=$2 FOR UPDATE OF m`, academia, id, usuario).Scan(&valor, &permitido)
	if err != nil {
		return 0, err
	}
	if !permitido {
		return 0, errAcesso
	}
	// A consulta seguinte enxerga baixas confirmadas enquanto o bloqueio era aguardado.
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM pagamentos WHERE academia_id=$1
		AND mensalidade_id=$2 AND estornado_em IS NULL)`, academia, id).Scan(&paga)
	if err != nil {
		return 0, err
	}
	if paga {
		return 0, errConflito
	}
	return valor, nil
}

func (s *Service) reservar(ctx context.Context, db *sql.DB, academia, id, usuario int64) (tentativa, error) {
	var t tentativa
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return t, err
	}
	defer tx.Rollback()
	// A mesma trava da conexão impede trocar o vendedor enquanto a tentativa nasce.
	if err = lockAcademia(ctx, tx, academia); err != nil {
		return t, err
	}
	// A recorrência bloqueia a assinatura antes de reservar o período.
	var assinatura int64
	err = tx.QueryRowContext(ctx, `SELECT s.id FROM assinaturas s JOIN mensalidades m
		ON m.academia_id=s.academia_id AND m.assinatura_id=s.id
		WHERE m.academia_id=$1 AND m.id=$2 FOR SHARE OF s`, academia, id).Scan(&assinatura)
	if err != nil {
		return t, err
	}
	valor, err := mensalidade(ctx, tx, academia, id, usuario)
	if err != nil {
		return t, err
	}
	var coberta bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM mp_recorrencias r JOIN mensalidades m
		ON m.academia_id=r.academia_id AND m.assinatura_id=r.assinatura_id
		WHERE r.academia_id=$1 AND m.id=$2 AND r.modo=$3 AND r.situacao<>'cancelada'
		AND m.competencia BETWEEN r.primeira_competencia AND r.ultima_competencia)`,
		academia, id, s.config.Mode).Scan(&coberta)
	if err != nil {
		return t, err
	}
	if coberta {
		return t, errConflito
	}
	var vendedor, modo string
	err = tx.QueryRowContext(ctx, `SELECT vendedor_id,modo FROM mp_conexoes WHERE academia_id=$1 AND modo=$2
		AND desconectado_em IS NULL FOR SHARE`, academia, s.config.Mode).Scan(&vendedor, &modo)
	if errors.Is(err, sql.ErrNoRows) {
		return t, errConflito
	}
	if err != nil {
		return t, err
	}
	if modo != s.config.Mode {
		return t, errConflito
	}
	t = tentativa{Academia: academia, Mensalidade: id, Valor: valor, Vendedor: vendedor, Modo: modo}
	var valorSalvo int64
	err = tx.QueryRowContext(ctx, `SELECT id,referencia,expira_em,url,valor_centavos FROM mp_checkouts
		WHERE academia_id=$1 AND mensalidade_id=$2 AND vendedor_id=$3 AND modo=$4
		AND expira_em>clock_timestamp() ORDER BY id DESC LIMIT 1`, academia, id, vendedor, modo).
		Scan(&t.ID, &t.Referencia, &t.Expira, &t.URL, &valorSalvo)
	if err == nil && valorSalvo != valor {
		return t, errConflito
	}
	if errors.Is(err, sql.ErrNoRows) {
		t.Novo = true
		r, e := aleatorio()
		if e != nil {
			return t, e
		}
		t.Referencia = "tp_" + r
		t.Expira = time.Now().UTC().Add(30 * time.Minute)
		err = tx.QueryRowContext(ctx, `INSERT INTO mp_checkouts(academia_id,mensalidade_id,referencia,vendedor_id,modo,valor_centavos,expira_em)
			VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, academia, id, t.Referencia, vendedor, modo, valor, t.Expira).Scan(&t.ID)
	}
	if err != nil {
		return t, err
	}
	return t, tx.Commit()
}

type preferencia struct {
	ID        string        `json:"id"`
	Collector identificador `json:"collector_id"`
	Reference string        `json:"external_reference"`
	Init      string        `json:"init_point"`
	Live      *bool         `json:"live_mode"`
	Items     []struct {
		Price    json.Number `json:"unit_price"`
		Currency string      `json:"currency_id"`
		Quantity int         `json:"quantity"`
	} `json:"items"`
}

func idPreferencia(id string) bool {
	if len(id) < 1 || len(id) > 200 {
		return false
	}
	for _, c := range id {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-' || c == '_') {
			return false
		}
	}
	return true
}

func urlCheckout(raw, id string) bool {
	if !idPreferencia(id) {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" || u.Fragment != "" {
		return false
	}
	switch strings.ToLower(u.Host) {
	case "www.mercadopago.com.br", "www.mercadopago.com", "sandbox.mercadopago.com.br", "sandbox.mercadopago.com":
	default:
		return false
	}
	caminho := strings.HasPrefix(u.Path, "/checkout/") || strings.HasPrefix(u.Path, "/mlb/checkout/")
	return caminho && len(u.Query()["pref_id"]) == 1 && u.Query().Get("pref_id") == id
}

func (s *Service) validarPreferencia(p preferencia, t tentativa) (string, error) {
	if string(p.Collector) != t.Vendedor || p.Reference != t.Referencia ||
		(p.Live != nil && *p.Live != (t.Modo == "live")) || len(p.Items) != 1 {
		return "", errIndisponivel
	}
	valor, ok := centavos(p.Items[0].Price)
	if !ok || valor != t.Valor || p.Items[0].Currency != "BRL" || p.Items[0].Quantity != 1 {
		return "", errIndisponivel
	}
	// O Mercado Pago orienta usar init_point também com contas de teste.
	u := p.Init
	if !urlCheckout(u, p.ID) {
		return "", errIndisponivel
	}
	return u, nil
}

func (s *Service) recuperarPreferencia(ctx context.Context, token string, t tentativa) (preferencia, error) {
	var found struct {
		Elements []preferencia `json:"elements"`
	}
	path := "/checkout/preferences/search?external_reference=" + url.QueryEscape(t.Referencia)
	if err := s.chamar(ctx, "GET", path, token, nil, &found, nil); err != nil {
		return preferencia{}, err
	}
	for _, p := range found.Elements {
		if p.Reference == t.Referencia && idPreferencia(p.ID) {
			var detalhe preferencia
			if err := s.chamar(ctx, "GET", "/checkout/preferences/"+url.PathEscape(p.ID), token, nil, &detalhe, nil); err != nil {
				return preferencia{}, err
			}
			return detalhe, nil
		}
	}
	return preferencia{}, errAguardando
}

func (s *Service) criarPreferencia(ctx context.Context, token string, t tentativa) (preferencia, error) {
	valor := json.Number(fmt.Sprintf("%d.%02d", t.Valor/100, t.Valor%100))
	retorno := s.config.PanelOrigin + "/financeiro?mercadopago=retorno"
	input := map[string]any{
		"items":              []any{map[string]any{"id": t.Referencia, "title": "Mensalidade", "quantity": 1, "currency_id": "BRL", "unit_price": valor}},
		"external_reference": t.Referencia, "expires": true, "expiration_date_to": t.Expira.Format(time.RFC3339),
		"notification_url": s.config.APIOrigin + "/mercadopago/webhook",
		"back_urls":        map[string]string{"success": retorno, "pending": retorno, "failure": retorno},
		"payment_methods":  map[string]any{"excluded_payment_types": []any{map[string]string{"id": "ticket"}, map[string]string{"id": "atm"}, map[string]string{"id": "account_money"}}},
	}
	var p preferencia
	err := s.chamar(ctx, "POST", "/checkout/preferences", token, input, &p, map[string]string{"X-Idempotency-Key": t.Referencia})
	return p, err
}

func (s *Service) checkout(ctx context.Context, db *sql.DB, academia, id, usuario int64) (any, error) {
	if !s.disponivel() {
		return nil, errIndisponivel
	}
	t, err := s.reservar(ctx, db, academia, id, usuario)
	if err != nil {
		return nil, err
	}
	if t.URL.Valid {
		return struct {
			URL string `json:"url"`
		}{t.URL.String}, nil
	}
	token, err := s.accessToken(ctx, db, academia, t.Vendedor)
	if err != nil {
		return nil, err
	}
	for i := 0; i < 10; i++ {
		v, err := s.finalizarCheckout(ctx, db, academia, id, usuario, t, token)
		if !errors.Is(err, errAguardando) {
			return v, err
		}
		// Outro pedido pode estar criando a preferência. Nunca repetimos um POST de resultado incerto.
		select {
		case <-ctx.Done():
			return nil, errIndisponivel
		case <-time.After(100 * time.Millisecond):
		}
	}
	return nil, errIndisponivel
}

func (s *Service) finalizarCheckout(ctx context.Context, db *sql.DB, academia, id, usuario int64, t tentativa, token string) (any, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	valor, err := mensalidade(ctx, tx, academia, id, usuario)
	if err != nil {
		return nil, err
	}
	var seller, modo string
	err = tx.QueryRowContext(ctx, `SELECT vendedor_id,modo FROM mp_conexoes WHERE academia_id=$1 AND modo=$2
		AND desconectado_em IS NULL FOR SHARE`, academia, s.config.Mode).Scan(&seller, &modo)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, errConflito
	}
	if err != nil {
		return nil, err
	}
	if seller != t.Vendedor || modo != t.Modo || valor != t.Valor {
		return nil, errConflito
	}
	var expira time.Time
	err = tx.QueryRowContext(ctx, `SELECT url,expira_em FROM mp_checkouts WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, t.ID).Scan(&t.URL, &expira)
	if err != nil {
		return nil, err
	}
	if !time.Now().Before(expira) {
		return nil, errConflito
	}
	if !t.URL.Valid {
		var p preferencia
		if t.Novo {
			p, err = s.criarPreferencia(ctx, token, t)
		} else {
			p, err = s.recuperarPreferencia(ctx, token, t)
		}
		if err != nil {
			return nil, err
		}
		u, err := s.validarPreferencia(p, t)
		if err != nil {
			return nil, err
		}
		_, err = tx.ExecContext(ctx, `UPDATE mp_checkouts SET preferencia_id=$3,url=$4 WHERE academia_id=$1 AND id=$2`, academia, t.ID, p.ID, u)
		if err != nil {
			return nil, err
		}
		t.URL = sql.NullString{String: u, Valid: true}
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	return struct {
		URL string `json:"url"`
	}{t.URL.String}, nil
}
