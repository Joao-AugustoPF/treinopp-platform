package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestFronteiraMensagens(t *testing.T) {
	for _, s := range []string{"http://fora.test", "https://x:y@seguro.test", "https://site.test/path", "https://teste.test?x=1", "//teste.test", "http://127.0.0.1.fora.test"} {
		if registrarMensagens(http.NewServeMux(), s) == nil {
			t.Error("origem indevida")
		}
	}
	m := http.NewServeMux()
	if err := registrarMensagens(m, ""); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	m.ServeHTTP(w, httptest.NewRequest("GET", "/v1/academias/8/whatsapp", nil))
	if w.Code != 503 {
		t.Fatal("falha sem serviço")
	}
	var contador int
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		contador++
		b, _ := io.ReadAll(r.Body)
		if r.URL.RequestURI() != "/whatsapp/webhook?a=1" || string(b) != " { } " || r.Header.Get("X-Hub-Signature-256") != "teste" || r.Header.Get("Cookie") != "" || r.Header.Get("X-Usuario") != "" {
			t.Error("encaminhamento indevido")
		}
		w.WriteHeader(202)
	}))
	defer fake.Close()
	m = http.NewServeMux()
	if err := registrarMensagens(m, fake.URL); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{"/whatsapp/webhook?a=1", "/v1/academias/8/alunos"} {
		r := httptest.NewRequest(http.MethodPost, p, strings.NewReader(" { } "))
		r.Header.Set("Cookie", "nao_repassar")
		r.Header.Set("X-Usuario", "nao_repassar")
		r.Header.Set("X-Hub-Signature-256", "teste")
		w := httptest.NewRecorder()
		m.ServeHTTP(w, r)
		if (p[1] == 'w' && w.Code != 202) || (p[1] == 'v' && w.Code != 404) {
			t.Error("resposta incorreta")
		}
	}
	if contador != 1 {
		t.Fatal("quantidade de chamadas")
	}
}
