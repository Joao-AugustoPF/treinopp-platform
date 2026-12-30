package ia

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
)

type transporte func(*http.Request) (*http.Response, error)

func (f transporte) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestProtocolos(t *testing.T) {
	for _, tc := range []struct{ nome, caminho, resposta string }{
		{"openai", "/v1/responses", `{"status":"completed","error":null,"output":[{"type":"reasoning"},{"type":"message","content":[{"type":"output_text","text":"Olá"},{"type":"output_text","text":" equipe"}]}]}`},
		{"anthropic", "/v1/messages", `{"stop_reason":"end_turn","content":[{"type":"text","text":"Olá"},{"type":"text","text":" equipe"}]}`},
	} {
		t.Run(tc.nome, func(t *testing.T) {
			calls := 0
			client := &http.Client{Transport: transporte(func(r *http.Request) (*http.Response, error) {
				calls++
				if r.Method != "POST" || r.URL.Path != tc.caminho || r.Header.Get("Content-Type") != "application/json" {
					t.Fatal("requisição inválida")
				}
				var body map[string]any
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
					t.Fatal(err)
				}
				if body["model"] != "modelo-teste" || body["tools"] != nil {
					t.Fatal("modelo ou ferramentas inválidos")
				}
				if tc.nome == "openai" {
					if r.Header.Get("Authorization") != "Bearer chave-teste" || body["store"] != false || body["instructions"] != "instrução" || body["input"] != "entrada" || body["max_output_tokens"] != float64(maxTokens) {
						t.Fatal("contrato OpenAI inválido")
					}
				} else {
					msgs, ok := body["messages"].([]any)
					if r.Header.Get("x-api-key") != "chave-teste" || r.Header.Get("anthropic-version") != "2023-06-01" || body["system"] != "instrução" || body["max_tokens"] != float64(maxTokens) || !ok || len(msgs) != 1 {
						t.Fatal("contrato Anthropic inválido")
					}
					msg, ok := msgs[0].(map[string]any)
					if !ok || msg["role"] != "user" || msg["content"] != "entrada" {
						t.Fatal("mensagem inválida")
					}
				}
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(tc.resposta)), Header: make(http.Header)}, nil
			})}
			p := provedor{tc.nome, "https://provedor.invalid", "chave-teste", "modelo-teste", client}
			texto, err := p.gerar(context.Background(), "instrução", "entrada")
			if err != nil || texto != "Olá equipe" || calls != 1 {
				t.Fatalf("resultado inválido: %v, chamadas %d", err, calls)
			}
		})
	}
}

func TestRespostasRejeitadas(t *testing.T) {
	for _, tc := range []struct {
		nome, prov, body string
		status           int
	}{
		{"erro HTTP", "openai", `segredo-do-provedor`, 401},
		{"erro JSON", "openai", `{"status":"completed","error":{"message":"segredo-do-provedor"}}`, 200},
		{"truncada", "openai", `{"status":"incomplete","output":[]}`, 200},
		{"mensagem incompleta", "openai", `{"status":"completed","output":[{"type":"message","status":"incomplete","content":[{"type":"output_text","text":"parcial"}]}]}`, 200},
		{"recusa", "openai", `{"status":"completed","output":[{"type":"message","content":[{"type":"refusal","refusal":"segredo-do-provedor"}]}]}`, 200},
		{"ferramenta", "openai", `{"status":"completed","output":[{"type":"function_call"}]}`, 200},
		{"vazia", "openai", `{"status":"completed","output":[]}`, 200},
		{"truncada", "anthropic", `{"stop_reason":"max_tokens","content":[{"type":"text","text":"parcial"}]}`, 200},
		{"recusa", "anthropic", `{"stop_reason":"refusal","content":[{"type":"text","text":"recusa"}]}`, 200},
		{"ferramenta", "anthropic", `{"stop_reason":"tool_use","content":[{"type":"tool_use"}]}`, 200},
		{"vazia", "anthropic", `{"stop_reason":"end_turn","content":[{"type":"text","text":"  "}]}`, 200},
		{"corpo excessivo", "anthropic", strings.Repeat("x", maxCorpo+1), 200},
		{"texto excessivo", "anthropic", `{"stop_reason":"end_turn","content":[{"type":"text","text":"` + strings.Repeat("x", maxTexto+1) + `"}]}`, 200},
		{"JSON inválido", "anthropic", `segredo-do-provedor`, 200},
	} {
		t.Run(tc.prov+"/"+tc.nome, func(t *testing.T) {
			client := &http.Client{Transport: transporte(func(*http.Request) (*http.Response, error) {
				return &http.Response{StatusCode: tc.status, Body: io.NopCloser(strings.NewReader(tc.body)), Header: make(http.Header)}, nil
			})}
			p := provedor{tc.prov, "https://provedor.invalid", "chave-teste", "modelo-teste", client}
			texto, err := p.gerar(context.Background(), "instrução", "entrada")
			if texto != "" || !errors.Is(err, ErrProvedor) || strings.Contains(err.Error(), "segredo") {
				t.Fatal("resposta inválida não foi recusada com segurança")
			}
		})
	}
}

func TestFalhaTransporte(t *testing.T) {
	p := provedor{"openai", "https://provedor.invalid", "chave-teste", "modelo-teste", &http.Client{Transport: transporte(func(*http.Request) (*http.Response, error) { return nil, errors.New("segredo-do-provedor") })}}
	_, err := p.gerar(context.Background(), "instrução", "entrada")
	if !errors.Is(err, ErrProvedor) || strings.Contains(err.Error(), "segredo") {
		t.Fatal("erro não sanitizado")
	}
}
