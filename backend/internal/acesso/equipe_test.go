package acesso

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEntradaConviteEquipe(t *testing.T) {
	zero, positivo, negativo := int64(0), int64(12), int64(-1)
	for _, caso := range []struct {
		nome    string
		entrada entradaConviteEquipe
		valida  bool
	}{
		{"recepção", entradaConviteEquipe{"recepcao", nil}, true},
		{"treinador", entradaConviteEquipe{"treinador", &positivo}, true},
		{"recepção com treinador", entradaConviteEquipe{"recepcao", &positivo}, false},
		{"treinador sem cadastro", entradaConviteEquipe{"treinador", nil}, false},
		{"treinador zero", entradaConviteEquipe{"treinador", &zero}, false},
		{"treinador negativo", entradaConviteEquipe{"treinador", &negativo}, false},
		{"admin", entradaConviteEquipe{"admin", nil}, false},
		{"aluno", entradaConviteEquipe{"aluno", nil}, false},
		{"vazio", entradaConviteEquipe{}, false},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			if got := caso.entrada.valida(); got != caso.valida {
				t.Fatalf("valida = %v, esperado %v", got, caso.valida)
			}
		})
	}
}

func TestConviteEquipeToken(t *testing.T) {
	a, resumo, err := gerarConviteEquipe()
	if err != nil {
		t.Fatal(err)
	}
	b, _, err := gerarConviteEquipe()
	if err != nil || a == b {
		t.Fatalf("falha na geração de tokens independentes: %v", err)
	}
	if !tokenEquipeValido(a) {
		t.Fatal("token gerado inválido")
	}
	esperado := sha256.Sum256([]byte(a))
	if !bytes.Equal(resumo, esperado[:]) {
		t.Fatal("resumo não corresponde ao SHA-256")
	}
	for _, token := range []string{"", "abc", a + "=", strings.Repeat("!", 43), base64.RawURLEncoding.EncodeToString(make([]byte, 31))} {
		if tokenEquipeValido(token) {
			t.Errorf("token inválido aceito: %q", token)
		}
	}
}

func TestRotasEquipeValidacaoHTTP(t *testing.T) {
	mux := http.NewServeMux()
	registrarEquipe(mux, nil)
	for _, caso := range []struct {
		metodo, rota, corpo string
		autenticado         bool
		status              int
	}{
		{"POST", "/v1/equipe/aceitar", `{"token":"abc"}`, false, 401},
		{"POST", "/v1/equipe/aceitar", `{"token":"abc"}`, true, 400},
		{"POST", "/v1/equipe/aceitar", `{"token":"abc","papel":"admin"}`, true, 400},
		{"POST", "/v1/equipe/aceitar", `{"token":`, true, 400},
		{"POST", "/v1/academias/1/equipe/convites", `{"papel":"recepcao"}`, false, 401},
		{"GET", "/v1/academias/1/equipe", "", false, 401},
		{"GET", "/v1/academias/1/minhas-reservas", "", false, 401},
	} {
		t.Run(caso.metodo+" "+caso.rota+" "+caso.corpo, func(t *testing.T) {
			r := httptest.NewRequest(caso.metodo, caso.rota, strings.NewReader(caso.corpo))
			if caso.autenticado {
				r = r.WithContext(withUser(context.Background(), 1))
			}
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, r)
			if w.Code != caso.status {
				t.Fatalf("status = %d, esperado %d", w.Code, caso.status)
			}
		})
	}
}
