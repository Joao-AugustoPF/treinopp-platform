package whatsapp

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"image"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestConfiguracaoEvolution(t *testing.T) {
	s := servicoTeste(t)
	for _, tc := range []struct {
		origem           string
		loopback, valida bool
	}{
		{"https://evolution.invalid", false, true}, {"http://127.0.0.1:8080", true, true},
		{"http://[::1]:8080", true, true}, {"http://localhost:8080", false, false},
		{"http://evolution.invalid", true, false}, {"https://user@evolution.invalid", true, false},
		{"https://evolution.invalid/?token=x", true, false}, {"https://evolution.invalid/path", true, false},
		{"https://127.0.0.1", false, false}, {"https://10.0.0.1", false, false},
	} {
		if origemEvolution(tc.origem, tc.loopback) != tc.valida {
			t.Errorf("origem %q", tc.origem)
		}
	}
	t.Setenv("WA_TOKEN_KEY", "")
	t.Setenv("WA_APP_SECRET", "")
	t.Setenv("WA_VERIFY_TOKEN", "")
	t.Setenv("EVOLUTION_URL", "https://evolution.invalid")
	t.Setenv("EVOLUTION_API_KEY", "chave-de-ensaio")
	t.Setenv("EVOLUTION_WEBHOOK_ORIGIN", "https://api.invalid")
	t.Setenv("EVOLUTION_WEBHOOK_SECRET", "0123456789abcdef0123456789abcdef")
	var err error
	s, err = Novo()
	if err != nil || !s.disponivelEvolution() || s.disponivel() {
		t.Fatal("Evolution deve funcionar sem a configuração oficial", err)
	}
	t.Setenv("EVOLUTION_WEBHOOK_SECRET", "curto")
	if _, err = Novo(); err == nil {
		t.Fatal("aceitou segredo curto")
	}
}

func TestQREAssinaturaEvolution(t *testing.T) {
	var b bytes.Buffer
	if err := png.Encode(&b, image.NewGray(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	encoded := base64.StdEncoding.EncodeToString(b.Bytes())
	if qrPNG(encoded) != "data:image/png;base64,"+encoded || qrPNG("data:image/png;base64,"+encoded) == "" {
		t.Fatal("PNG válido recusado")
	}
	for _, entrada := range []string{"https://imagem.invalid/qr.png", "data:image/svg+xml;base64," + encoded,
		base64.StdEncoding.EncodeToString([]byte("não é PNG")), strings.Repeat("a", 512*1024+1)} {
		if qrPNG(entrada) != "" {
			t.Fatal("QR inválido aceito")
		}
	}
	s := &Servico{evolution: configuracaoEvolution{segredo: strings.Repeat("x", 32)}}
	a := s.segredoEvolution(1, "tp_"+strings.Repeat("a", 32))
	if len(a) != 43 || a == s.segredoEvolution(2, "tp_"+strings.Repeat("a", 32)) ||
		a == s.segredoEvolution(1, "tp_"+strings.Repeat("b", 32)) {
		t.Fatal("assinatura sem vínculo")
	}
}

func TestEntradaEvolution(t *testing.T) {
	for _, tc := range []struct {
		jid, alt       string
		fromMe, aceita bool
	}{
		{"5511900000051@s.whatsapp.net", "", false, true},
		{"12345@lid", "5511900000051@s.whatsapp.net", false, true},
		{"12345@lid", "", false, false}, {"12345@g.us", "", false, false},
		{"status@broadcast", "", false, false}, {"5511900000051@s.whatsapp.net", "", true, false},
	} {
		var m eventoMensagemEvolution
		m.Key = chaveEvolution{ID: "id.ensaio", RemoteJid: tc.jid, RemoteJidAlt: tc.alt, FromMe: &tc.fromMe}
		m.Timestamp, _ = json.Marshal(time.Now().Unix())
		m.Message.Extended.Text = "Olá"
		entrada, ok := entradaEvolution(m)
		if ok != tc.aceita || ok && (entrada.Type != "text" || entrada.Text.Body != "Olá") {
			t.Errorf("jid %q", tc.jid)
		}
	}
	for _, payload := range []string{`{"update":{"status":4}}`, `{"update":{"messageStatus":"READ"}}`,
		`{"update":{"ack":4}}`, `{"ack":4}`, `{"data":{"update":{"status":"PLAYED"}}}`} {
		var m eventoMensagemEvolution
		if json.Unmarshal([]byte(payload), &m) != nil || statusEvolution(m) != "read" {
			t.Errorf("status %s", payload)
		}
	}
}

func TestEnvioEvolutionSemRede(t *testing.T) {
	s := &Servico{evolution: configuracaoEvolution{origem: "https://evolution.invalid", chave: "chave-de-ensaio",
		webhook: "https://api.invalid", segredo: strings.Repeat("s", 32)}}
	nome := "tp_" + strings.Repeat("a", 32)
	for _, tc := range []struct {
		status   int
		resposta string
		esperado error
	}{
		{200, `{"key":{"id":"id.ensaio"}}`, nil}, {400, `{}`, ErrEnvioRecusado},
		{500, `{}`, ErrEnvioIncerto}, {200, `{}`, ErrEnvioIncerto},
	} {
		s.client = &http.Client{Transport: transporte(func(r *http.Request) (*http.Response, error) {
			if r.Header.Get("apikey") != "chave-de-ensaio" {
				t.Fatal("chave inválida")
			}
			resposta := func(corpo string) (*http.Response, error) {
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(corpo)), Header: make(http.Header)}, nil
			}
			if r.URL.Path == "/instance/fetchInstances" {
				return resposta(`[{"name":"` + nome + `","ownerJid":"5511900000051@s.whatsapp.net"}]`)
			}
			if r.URL.Path == "/instance/connectionState/"+nome {
				return resposta(`{"instance":{"instanceName":"` + nome + `","state":"open"}}`)
			}
			if r.URL.Path != "/message/sendText/"+nome || r.Header.Get("apikey") != "chave-de-ensaio" {
				t.Fatal("destino inválido")
			}
			var corpo map[string]any
			if json.NewDecoder(r.Body).Decode(&corpo) != nil || corpo["number"] != "5511900000051" || corpo["text"] != "Olá" {
				t.Fatal("corpo inválido")
			}
			return &http.Response{StatusCode: tc.status, Body: io.NopCloser(strings.NewReader(tc.resposta)), Header: make(http.Header)}, nil
		})}
		id, err := s.enviar(context.Background(), canal{provedor: "evolution", instancia: nome, telefone: "+5511900000051"}, 1, "+5511900000051",
			map[string]any{"type": "text", "text": map[string]string{"body": "Olá"}})
		if !errors.Is(err, tc.esperado) || err == nil && id != "id.ensaio" {
			t.Fatalf("envio: %v", err)
		}
	}
}

func TestEnvioEvolutionNaoMudaDeNumero(t *testing.T) {
	nome := "tp_" + strings.Repeat("a", 32)
	s := &Servico{evolution: configuracaoEvolution{origem: "https://evolution.invalid", chave: "chave-de-ensaio",
		webhook: "https://api.invalid", segredo: "0123456789abcdef0123456789abcdef"}}
	s.client = &http.Client{Transport: transporte(func(r *http.Request) (*http.Response, error) {
		if r.URL.Path != "/instance/fetchInstances" {
			t.Fatal("envio autorizado para outro número")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(
			`[{"name":"` + nome + `","ownerJid":"5511900000052@s.whatsapp.net"}]`)), Header: make(http.Header)}, nil
	})}
	_, err := s.enviar(context.Background(), canal{provedor: "evolution", instancia: nome, telefone: "+5511900000051"},
		1, "+5511900000051", map[string]any{"type": "text", "text": map[string]string{"body": "Olá"}})
	if !errors.Is(err, ErrEnvioRecusado) {
		t.Fatal("número divergente aceito")
	}
}

func TestWebhookEvolutionRecusaAssinaturaDeOutroEspaco(t *testing.T) {
	s := &Servico{evolution: configuracaoEvolution{origem: "https://evolution.invalid", chave: "chave-de-ensaio",
		webhook: "https://api.invalid", segredo: "0123456789abcdef0123456789abcdef"}}
	nome := "tp_" + strings.Repeat("a", 32)
	outro := "tp_" + strings.Repeat("b", 32)
	for _, tc := range []struct{ academia, instancia, segredo string }{
		{"2", nome, s.segredoEvolution(1, nome)},
		{"1", outro, s.segredoEvolution(1, nome)},
		{"01", nome, s.segredoEvolution(1, nome)},
		{"1", nome, ""},
	} {
		corpo, _ := json.Marshal(map[string]any{"event": "messages.upsert", "instance": tc.instancia, "data": map[string]any{}})
		r := httptest.NewRequest("POST", "/whatsapp/evolution/webhook/"+tc.academia, bytes.NewReader(corpo))
		r.SetPathValue("id", tc.academia)
		r.Header.Set("X-Treinopp-Evolution-Secret", tc.segredo)
		w := httptest.NewRecorder()
		s.receberEvolution(w, r, nil)
		if w.Code != 401 {
			t.Fatalf("assinatura de outro contexto aceita: %d", w.Code)
		}
	}
}
