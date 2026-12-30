package ia

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	maxCorpo  = 256 << 10
	maxTexto  = 32 << 10
	maxTokens = 1024
)

type provedor struct {
	nome, origem, chave, modelo string
	client                      *http.Client
}

func (p provedor) disponivel() bool { return p.chave != "" && p.modelo != "" }

// gerar envia uma única solicitação sem ferramentas e descarta corpos de erro.
func (p provedor) gerar(ctx context.Context, instrucao, entrada string) (string, error) {
	if !p.disponivel() {
		return "", ErrIndisponivel
	}
	var payload any
	var caminho string
	switch p.nome {
	case "openai":
		caminho = "/v1/responses"
		payload = map[string]any{"model": p.modelo, "store": false, "instructions": instrucao, "input": entrada, "max_output_tokens": maxTokens}
	case "anthropic":
		caminho = "/v1/messages"
		payload = map[string]any{"model": p.modelo, "system": instrucao, "messages": []map[string]string{{"role": "user", "content": entrada}}, "max_tokens": maxTokens}
	default:
		return "", ErrIndisponivel
	}
	b, err := json.Marshal(payload)
	if err != nil {
		return "", ErrProvedor
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.origem+caminho, bytes.NewReader(b))
	if err != nil {
		return "", ErrProvedor
	}
	req.Header.Set("Content-Type", "application/json")
	if p.nome == "openai" {
		req.Header.Set("Authorization", "Bearer "+p.chave)
	} else {
		req.Header.Set("x-api-key", p.chave)
		req.Header.Set("anthropic-version", "2023-06-01")
	}
	res, err := p.client.Do(req)
	if err != nil {
		return "", ErrProvedor
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return "", ErrProvedor
	}
	b, err = io.ReadAll(io.LimitReader(res.Body, maxCorpo+1))
	if err != nil || len(b) > maxCorpo {
		return "", ErrProvedor
	}
	var partes []string
	if p.nome == "openai" {
		var resposta struct {
			Status     string          `json:"status"`
			Error      json.RawMessage `json:"error"`
			Incomplete json.RawMessage `json:"incomplete_details"`
			Output     []struct {
				Type    string                        `json:"type"`
				Status  string                        `json:"status"`
				Content []struct{ Type, Text string } `json:"content"`
			} `json:"output"`
		}
		if json.Unmarshal(b, &resposta) != nil || resposta.Status != "completed" || !nulo(resposta.Error) || !nulo(resposta.Incomplete) {
			return "", ErrProvedor
		}
		for _, item := range resposta.Output {
			if item.Type == "reasoning" {
				continue
			}
			if item.Type != "message" || (item.Status != "" && item.Status != "completed") {
				return "", ErrProvedor
			}
			for _, c := range item.Content {
				if c.Type != "output_text" {
					return "", ErrProvedor
				}
				partes = append(partes, c.Text)
			}
		}
	} else {
		var resposta struct {
			StopReason string                        `json:"stop_reason"`
			Error      json.RawMessage               `json:"error"`
			Content    []struct{ Type, Text string } `json:"content"`
		}
		if json.Unmarshal(b, &resposta) != nil || resposta.StopReason != "end_turn" || !nulo(resposta.Error) {
			return "", ErrProvedor
		}
		for _, c := range resposta.Content {
			if c.Type != "text" {
				return "", ErrProvedor
			}
			partes = append(partes, c.Text)
		}
	}
	texto := strings.TrimSpace(strings.Join(partes, ""))
	if texto == "" || len(texto) > maxTexto {
		return "", ErrProvedor
	}
	return texto, nil
}

func nulo(b json.RawMessage) bool { return len(b) == 0 || string(b) == "null" }

func cliente() *http.Client {
	return &http.Client{Timeout: 30 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}
