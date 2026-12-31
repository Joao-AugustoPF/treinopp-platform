package mercadopago

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

type transporteTeste func(*http.Request) (*http.Response, error)

func (f transporteTeste) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestPeriodoRecorrencia(t *testing.T) {
	fuso, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		t.Fatal(err)
	}
	data := func(s string) time.Time {
		v, e := time.Parse("2006-01-02", s)
		if e != nil {
			t.Fatal(e)
		}
		return v
	}
	agora := time.Date(2028, 1, 1, 12, 0, 0, 0, fuso)
	p, ok := periodoRecorrencia(data("2028-01-31"), data("2028-05-30"), data("2028-01-01"), agora, fuso,
		map[string]bool{"2028-01": true, "2028-04": true})
	if !ok || p.Primeira != "2028-02-01" || p.Ultima != "2028-03-01" ||
		p.Inicio.In(fuso).Format("2006-01-02") != "2028-02-29" || p.Fim.In(fuso).Format("2006-01-02") != "2028-03-31" {
		t.Fatalf("período inesperado: %+v, %t", p, ok)
	}
	_, ok = periodoRecorrencia(data("2028-01-15"), data("2028-01-31"), data("2028-02-01"), agora, fuso, nil)
	if ok {
		t.Fatal("assinatura encerrada aceita")
	}
	_, ok = periodoRecorrencia(data("2028-01-15"), data("2028-02-14"), data("2028-01-01"), agora, fuso,
		map[string]bool{"2028-01": true})
	if ok {
		t.Fatal("competência paga aceita")
	}
	p, ok = periodoRecorrencia(data("2028-01-15"), data("2028-03-20"), data("2028-01-01"), agora, fuso, nil)
	if !ok || p.Ultima != "2028-03-01" || p.Fim.In(fuso).Format("2006-01-02") != "2028-03-20" {
		t.Fatalf("último mês parcial incorreto: %+v", p)
	}
}

func TestRecorrenciaRespeitaPausaEParcelasDeslocadas(t *testing.T) {
	dia := func(m time.Month, d int) time.Time { return time.Date(2028, m, d, 0, 0, 0, 0, time.UTC) }
	inicio := dia(1, 10)
	ajustadas := map[string]time.Time{"2028-02": dia(2, 19), "2028-03": dia(3, 19), "2028-05": dia(5, 19)}
	p, ok := periodoNoCalendario(inicio, dia(6, 10), inicio, inicio, time.UTC, nil, ajustadas)
	if !ok || p.Primeira != "2028-02-01" || p.Ultima != "2028-03-01" || !p.Inicio.Equal(dia(2, 19)) {
		t.Fatal(p, ok)
	}
	_, ok = periodoNoCalendario(inicio, dia(6, 10), inicio, inicio, time.UTC, nil, map[string]time.Time{})
	if ok {
		t.Fatal("calendário sem parcelas habilitou débito")
	}
}

func TestDebitoDentroDaVigenciaAutorizada(t *testing.T) {
	inicio := time.Date(2028, 2, 15, 3, 0, 0, 0, time.UTC)
	fim := time.Date(2028, 3, 31, 23, 59, 59, 0, time.UTC)
	if debitoNoPeriodo(inicio.Add(-time.Second), inicio, fim) ||
		!debitoNoPeriodo(inicio, inicio, fim) || !debitoNoPeriodo(fim, inicio, fim) ||
		debitoNoPeriodo(fim.Add(time.Second), inicio, fim) {
		t.Fatal("débito fora da vigência aceito")
	}
}

func TestPreapprovalValidacao(t *testing.T) {
	inicio := time.Date(2028, 2, 15, 0, 0, 0, 0, time.UTC)
	fim := time.Date(2028, 4, 14, 23, 59, 59, 0, time.UTC)
	r := recorrencia{Referencia: "tr_ref", Vendedor: "123", Modo: "sandbox", Valor: 18765, Inicio: inicio, Fim: fim}
	var p preapproval
	if err := json.Unmarshal([]byte(`{"id":"Ab-1","collector_id":123,"external_reference":"tr_ref","status":"pending","init_point":"https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=Ab-1","auto_recurring":{"frequency":1,"frequency_type":"months","transaction_amount":187.65,"currency_id":"BRL","start_date":"2028-02-15T00:00:00Z","end_date":"2028-04-14T23:59:59Z"}}`), &p); err != nil {
		t.Fatal(err)
	}
	if status, err := validarPreapproval(p, r); err != nil || status != "pendente" {
		t.Fatal(status, err)
	}
	live := true
	p.Live = &live
	if _, err := validarPreapproval(p, r); err == nil {
		t.Fatal("modo divergente aceito")
	}
	p.Live = nil
	p.Collector = "124"
	if _, err := validarPreapproval(p, r); err == nil {
		t.Fatal("vendedor divergente aceito")
	}
	p.Collector = "123"
	p.Recurring.Amount = "187.64"
	if _, err := validarPreapproval(p, r); err == nil {
		t.Fatal("valor divergente aceito")
	}
	for _, u := range []string{
		"https://www.mercadopago.com.br.evil.test/subscriptions/checkout?preapproval_id=Ab-1",
		"https://evil.test@www.mercadopago.com.br/subscriptions/checkout?preapproval_id=Ab-1",
		"http://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=Ab-1",
		"https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=Ab-1&preapproval_id=outro",
	} {
		if urlAutorizacao(u, "Ab-1") {
			t.Errorf("URL aceita: %s", u)
		}
	}
}

func TestCriarPreapprovalSemCartao(t *testing.T) {
	s, err := New(configuracao())
	if err != nil {
		t.Fatal(err)
	}
	s.client.Transport = transporteTeste(func(req *http.Request) (*http.Response, error) {
		if req.Method != "POST" || req.URL.Path != "/preapproval" || req.Header.Get("Authorization") != "Bearer token-teste" ||
			req.Header.Get("X-Idempotency-Key") != "tr_ref" {
			t.Error("requisição incorreta")
		}
		var body map[string]any
		d := json.NewDecoder(req.Body)
		d.UseNumber()
		if err := d.Decode(&body); err != nil {
			t.Fatal(err)
		}
		auto, ok := body["auto_recurring"].(map[string]any)
		if !ok || auto["transaction_amount"] != json.Number("187.65") || auto["currency_id"] != "BRL" ||
			body["payer_email"] != "aluno@example.org" || body["status"] != "pending" || body["card_token_id"] != nil ||
			body["back_url"] != "https://painel.example.test/financeiro?mercadopago=retorno" {
			t.Error("corpo incorreto")
		}
		return &http.Response{StatusCode: 201, Body: io.NopCloser(strings.NewReader(`{"id":"pre-1","status":"pending"}`)), Header: make(http.Header)}, nil
	})
	p, err := s.criarPreapproval(t.Context(), "token-teste", "aluno@example.org", recorrencia{Referencia: "tr_ref", Valor: 18765})
	if err != nil || p.ID != "pre-1" {
		t.Fatal(p.ID, err)
	}
}

func TestAssinaturaAlfanumerica(t *testing.T) {
	now := time.Now()
	ts := fmt.Sprint(now.Unix())
	h := hmac.New(sha256.New, []byte("segredo"))
	_, _ = h.Write([]byte("id:ab-12;request-id:req;ts:" + ts + ";"))
	sig := "ts=" + ts + ",v1=" + hex.EncodeToString(h.Sum(nil))
	if !assinaturaValida("segredo", "Ab-12", "req", sig, now) || assinaturaValida("segredo", "Ab/12", "req", sig, now) {
		t.Fatal("validação do identificador incorreta")
	}
}

func TestBuscarParcelasContinuaDepoisDeFalha(t *testing.T) {
	s, err := New(configuracao())
	if err != nil {
		t.Fatal(err)
	}
	var chamadas []string
	s.client.Transport = transporteTeste(func(req *http.Request) (*http.Response, error) {
		chamadas = append(chamadas, req.URL.Path)
		status, body := 200, ""
		switch req.URL.Path {
		case "/authorized_payments/search":
			body = `{"results":[{"id":"parcela-1","preapproval_id":"pre-1"},{"id":"parcela-2","preapproval_id":"pre-1"}],"paging":{"total":2}}`
		case "/authorized_payments/parcela-1":
			status, body = 503, `{}`
		case "/authorized_payments/parcela-2":
			body = `{"id":"errado","preapproval_id":"pre-1"}`
		default:
			t.Fatalf("requisição inesperada: %s", req.URL.Path)
		}
		return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Header: make(http.Header)}, nil
	})
	err = s.buscarParcelas(t.Context(), nil, 1, "123", "token-teste", "pre-1")
	if err != errIndisponivel || len(chamadas) != 3 || chamadas[2] != "/authorized_payments/parcela-2" {
		t.Fatalf("falha interrompeu a busca: %v %v", err, chamadas)
	}
}
