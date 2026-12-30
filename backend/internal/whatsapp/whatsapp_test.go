package whatsapp

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type transporte func(*http.Request) (*http.Response, error)

func (f transporte) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func servicoTeste(t *testing.T) *Servico {
	t.Helper()
	t.Setenv("WA_QA_PORT", "")
	t.Setenv("WA_APP_SECRET", "segredo-de-ensaio")
	t.Setenv("WA_VERIFY_TOKEN", "verificacao-de-ensaio")
	t.Setenv("WA_TOKEN_KEY", base64.StdEncoding.EncodeToString([]byte("12345678901234567890123456789012")))
	t.Setenv("WA_GRAPH_VERSION", "")
	t.Setenv("EVOLUTION_URL", "")
	t.Setenv("EVOLUTION_API_KEY", "")
	t.Setenv("EVOLUTION_WEBHOOK_ORIGIN", "")
	t.Setenv("EVOLUTION_WEBHOOK_SECRET", "")
	t.Setenv("EVOLUTION_QA_PORT", "")
	s, err := Novo()
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestCifraPorAcademia(t *testing.T) {
	s := servicoTeste(t)
	dado, err := s.cifrar(1, "123", "token-de-ensaio")
	if err != nil || strings.Contains(string(dado), "token-de-ensaio") {
		t.Fatal("cifra inválida")
	}
	if valor, err := s.decifrar(1, "123", dado); err != nil || valor != "token-de-ensaio" {
		t.Fatal("falha ao abrir")
	}
	for _, tc := range []struct {
		a      int64
		numero string
		dado   []byte
	}{
		{2, "123", dado}, {1, "456", dado}, {1, "123", []byte("curto")},
	} {
		if _, err := s.decifrar(tc.a, tc.numero, tc.dado); !errors.Is(err, errIndisponivel) {
			t.Fatal("aceitou credencial de outro contexto")
		}
	}
	t.Setenv("WA_TOKEN_KEY", "YQ==")
	if _, err := Novo(); err == nil {
		t.Fatal("aceitou chave curta")
	}
}

func TestDesafioEAssinatura(t *testing.T) {
	s := servicoTeste(t)
	for _, tc := range []struct {
		token  string
		status int
	}{{"verificacao-de-ensaio", 200}, {"outro", 401}} {
		r := httptest.NewRequest("GET", "/whatsapp/webhook?hub.mode=subscribe&hub.verify_token="+tc.token+"&hub.challenge=42", nil)
		w := httptest.NewRecorder()
		s.desafio(w, r)
		if w.Code != tc.status || tc.status == 200 && w.Body.String() != "42" {
			t.Fatalf("desafio %d", w.Code)
		}
	}
	corpo := []byte(`{"object":"whatsapp_business_account","entry":[]}`)
	h := hmac.New(sha256.New, []byte(s.appSecret))
	_, _ = h.Write(corpo)
	sig := "sha256=" + hex.EncodeToString(h.Sum(nil))
	if !assinaturaValida(s.appSecret, sig, corpo) || assinaturaValida(s.appSecret, sig, append(corpo, ' ')) ||
		assinaturaValida(s.appSecret, "sha256=erro", corpo) {
		t.Fatal("validação da assinatura incorreta")
	}
	r := httptest.NewRequest("POST", "/whatsapp/webhook", strings.NewReader("{}"))
	r.Header.Set("X-Hub-Signature-256", sig)
	w := httptest.NewRecorder()
	s.receber(w, r, nil)
	if w.Code != 401 {
		t.Fatalf("corpo alterado: %d", w.Code)
	}
}

func TestNumeroNaWABAeEnvio(t *testing.T) {
	s := servicoTeste(t)
	s.client.Transport = transporte(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host != "graph.facebook.com" || r.Header.Get("Authorization") != "Bearer token-de-ensaio" {
			t.Fatal("origem ou autorização inválida")
		}
		switch {
		case r.Method == "GET" && r.URL.Path == "/v26.0/123/phone_numbers":
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"data":[{"id":"456","display_phone_number":"+55 11 90000-0048"}]}`)), Header: make(http.Header)}, nil
		case r.Method == "POST" && r.URL.Path == "/v26.0/456/messages":
			var p map[string]any
			if json.NewDecoder(r.Body).Decode(&p) != nil || p["to"] != "5511900000048" || p["type"] != "template" {
				t.Fatal("payload incorreto")
			}
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"messages":[{"id":"wamid.ensaio"}]}`)), Header: make(http.Header)}, nil
		}
		return nil, errors.New("rota inesperada")
	})
	c := configuracao{"123", "456", "token-de-ensaio"}
	tel, err := s.verificarNumero(context.Background(), c)
	if err != nil || tel != "+5511900000048" {
		t.Fatalf("telefone: %s %v", tel, err)
	}
	c.Numero = "789"
	if _, err = s.verificarNumero(context.Background(), c); !errors.Is(err, errDados) {
		t.Fatal("aceitou número de outra WABA")
	}
	enc, err := s.cifrar(1, "456", c.Token)
	if err != nil {
		t.Fatal(err)
	}
	id, err := s.enviar(context.Background(), canal{numero: "456", token: enc}, 1, tel, map[string]any{"type": "template"})
	if err != nil || id != "wamid.ensaio" {
		t.Fatal("envio inválido")
	}
}

func TestConteudoEStatus(t *testing.T) {
	for _, tc := range []struct{ entrada, tipo, conteudo string }{
		{"image", "imagem", "Imagem recebida"}, {"audio", "audio", "Áudio recebido"},
		{"document", "documento", "Documento recebido"}, {"video", "video", "Vídeo recebido"},
		{"unknown", "outro", "Mensagem de outro tipo recebida"},
	} {
		tipo, conteudo := conteudoEntrada(mensagemMeta{Type: tc.entrada})
		if tipo != tc.tipo || conteudo != tc.conteudo {
			t.Fatal("descrição insegura")
		}
	}
	if normalizarTelefone("(11) 90000-0048") != "+5511900000048" || normalizarTelefone("+1 212 555 0123") != "+12125550123" ||
		normalizarTelefone("11abc") != "" {
		t.Fatal("normalização incorreta")
	}
	if prioridade("lida") <= prioridade("entregue") || prioridade("entregue") <= prioridade("falha") ||
		prioridade("falha") <= prioridade("enviada") {
		t.Fatal("ordem inválida")
	}
}
