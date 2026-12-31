package main

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

type resposta func(*http.Request) (*http.Response, error)

func (f resposta) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestIdentidadeRecusaAlterarContaOuOperarComCadastroAberto(t *testing.T) {
	for _, caso := range []struct{ nome, realm, usuarios, mensagem string }{
		{"existente", `{"realm":"treinopp","verifyEmail":true}`, "1", "Já existem contas"},
		{"aberto", `{"realm":"treinopp","verifyEmail":true,"registrationAllowed":true}`, "", "fechado"},
		{"sem confirmação", `{"realm":"treinopp"}`, "", "fechado"},
		{"outro realm", `{"realm":"master","verifyEmail":true}`, "", "fechado"},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			k := novoCliente("login.example.org")
			k.client.Transport = resposta(func(r *http.Request) (*http.Response, error) {
				if r.URL.Host != "identidade:8080" || r.Host != k.host {
					t.Fatal("destino inesperado")
				}
				var dados string
				switch r.Method + " " + r.URL.Path {
				case "POST /realms/master/protocol/openid-connect/token":
					dados = `{"access_token":"qa"}`
				case "GET " + adminRealm:
					dados = caso.realm
				case "GET " + adminRealm + "/users/count":
					dados = caso.usuarios
				default:
					t.Fatal("operação indevida")
				}
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(dados))}, nil
			})
			_, err := k.criar(t.Context(), "gestor@example.org", "Gestor", "Inicial", "qa")
			if err == nil || !strings.Contains(err.Error(), caso.mensagem) {
				t.Fatal("recusa esperada:", caso.mensagem)
			}
		})
	}
}

func TestChaveObrigatoria(t *testing.T) {
	if senha, pacote, err := senhaInicial("invalida"); err == nil || senha != "" || pacote != "" {
		t.Fatal("chave inválida deve impedir a criação da senha")
	}
}
