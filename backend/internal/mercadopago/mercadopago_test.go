package mercadopago

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func configuracao() Config {
	return Config{ClientID: "id", ClientSecret: "segredo", WebhookSecret: "assinatura",
		TokenKey:    base64.StdEncoding.EncodeToString([]byte(strings.Repeat("k", 32))),
		PanelOrigin: "https://painel.example.test", APIOrigin: "https://api.example.test", Mode: "sandbox"}
}

func TestConfiguracaoECifra(t *testing.T) {
	sem, err := New(Config{})
	if err != nil || sem.disponivel() {
		t.Fatal("sem configuração deve ficar indisponível")
	}
	c := configuracao()
	c.TokenKey = "curta"
	if _, err = New(c); err == nil {
		t.Fatal("chave inválida aceita")
	}
	c = configuracao()
	c.APIOrigin = "http://api.example.test"
	if _, err = New(c); err == nil {
		t.Fatal("origem insegura aceita")
	}
	s, err := New(configuracao())
	if err != nil {
		t.Fatal(err)
	}
	enc, err := s.cifrar(1, "access:123", "credencial de ensaio")
	if err != nil {
		t.Fatal(err)
	}
	plain, err := s.decifrar(1, "access:123", enc)
	if err != nil || plain != "credencial de ensaio" {
		t.Fatal("cifra não recuperada")
	}
	if _, err = s.decifrar(2, "access:123", enc); err == nil {
		t.Fatal("cifra aceita em outra academia")
	}
	if _, err = s.decifrar(1, "refresh:123", enc); err == nil {
		t.Fatal("cifra aceita em outra finalidade")
	}
	liveConfig := configuracao()
	liveConfig.Mode = "live"
	live, _ := New(liveConfig)
	if _, err = live.decifrar(1, "access:123", enc); err == nil {
		t.Fatal("cifra aceita em outro modo")
	}
	enc[len(enc)-1] ^= 1
	if _, err = s.decifrar(1, "access:123", enc); err == nil {
		t.Fatal("cifra adulterada aceita")
	}
}

func TestAssinatura(t *testing.T) {
	now := time.Now()
	ts := fmt.Sprint(now.Unix())
	h := hmac.New(sha256.New, []byte("segredo"))
	_, _ = h.Write([]byte("id:123;request-id:req-1;ts:" + ts + ";"))
	sig := "ts=" + ts + ",v1=" + hex.EncodeToString(h.Sum(nil))
	if !assinaturaValida("segredo", "123", "req-1", sig, now) {
		t.Fatal("assinatura válida rejeitada")
	}
	for _, test := range []struct {
		id, request, sig string
		data             time.Time
	}{
		{"124", "req-1", sig, now}, {"123", "req-2", sig, now}, {"123", "req-1", sig, now.Add(25 * time.Hour)},
		{"123", "req-1", sig + ",ts=" + ts, now}, {"123", "req;1", sig, now},
	} {
		if assinaturaValida("segredo", test.id, test.request, test.sig, test.data) {
			t.Fatal("assinatura inválida aceita")
		}
	}
}

func TestValoresEFormas(t *testing.T) {
	for _, tc := range []struct {
		n  string
		v  int64
		ok bool
	}{
		{"123.45", 12345, true}, {"0.1", 10, true}, {"1.2300", 123, true}, {"10", 1000, true},
		{"1.234", 0, false}, {"-1", 0, false}, {"1e99", 0, false}, {"9223372036854775808", 0, false}, {"", 0, false},
	} {
		v, ok := centavos(json.Number(tc.n))
		if ok != tc.ok || ok && v != tc.v {
			t.Errorf("valor %q: %d, %t", tc.n, v, ok)
		}
	}
	if forma(pagamentoMP{Method: "pix", Type: "bank_transfer"}) != "pix" ||
		forma(pagamentoMP{Method: "visa", Type: "credit_card"}) != "cartao_credito" ||
		forma(pagamentoMP{Method: "ticket", Type: "ticket"}) != "" {
		t.Fatal("forma inválida")
	}
}

func TestPreferencia(t *testing.T) {
	s, _ := New(configuracao())
	tentativa := tentativa{Vendedor: "123", Referencia: "ref", Modo: "sandbox", Valor: 12345}
	p := preferencia{ID: "abc-1", Collector: "123", Reference: "ref", Init: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=abc-1"}
	p.Items = append(p.Items, struct {
		Price    json.Number `json:"unit_price"`
		Currency string      `json:"currency_id"`
		Quantity int         `json:"quantity"`
	}{"123.45", "BRL", 1})
	if _, err := s.validarPreferencia(p, tentativa); err != nil {
		t.Fatal(err)
	}
	p.Collector = "124"
	if _, err := s.validarPreferencia(p, tentativa); err == nil {
		t.Fatal("vendedor incorreto aceito")
	}
	for _, u := range []string{"https://www.mercadopago.com.br.evil.test/checkout/x?pref_id=abc-1",
		"https://evil.test@www.mercadopago.com.br/checkout/x?pref_id=abc-1", "http://www.mercadopago.com.br/checkout/x?pref_id=abc-1",
		"https://www.mercadopago.com.br/checkout/x?pref_id=outro"} {
		if urlCheckout(u, "abc-1") {
			t.Errorf("URL inválida aceita: %s", u)
		}
	}
}

func TestPreferenciaUsaCentavosEConta(t *testing.T) {
	s, _ := New(configuracao())
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "POST" || r.URL.Path != "/checkout/preferences" || r.Header.Get("Authorization") != "Bearer token-teste" || r.Header.Get("X-Idempotency-Key") != "ref" {
			t.Error("requisição incorreta")
		}
		var body struct {
			Items []struct {
				Price    json.Number `json:"unit_price"`
				Currency string      `json:"currency_id"`
			} `json:"items"`
			Fee       any    `json:"marketplace_fee"`
			Reference string `json:"external_reference"`
		}
		d := json.NewDecoder(r.Body)
		d.UseNumber()
		if d.Decode(&body) != nil || len(body.Items) != 1 || body.Items[0].Price != "123.45" || body.Items[0].Currency != "BRL" || body.Fee != nil || body.Reference != "ref" {
			t.Error("preferência incorreta")
		}
		_, _ = w.Write([]byte(`{"id":"abc","collector_id":123,"external_reference":"ref","init_point":"https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=abc"}`))
	}))
	defer server.Close()
	s.base = server.URL
	if _, err := s.criarPreferencia(t.Context(), "token-teste", tentativa{Referencia: "ref", Valor: 12345, Expira: time.Now().Add(time.Minute)}); err != nil {
		t.Fatal(err)
	}
}
