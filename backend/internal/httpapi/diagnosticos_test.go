package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"treinopp/backend/internal/web"
)

func TestDiagnostics(t *testing.T) {
	for _, tc := range []struct {
		name, path, event, group string
		status                   int
		elapsed                  time.Duration
	}{
		{"normal", "/v1/marcador-privado", "", "", 200, time.Millisecond},
		{"erro", "/v1/marcador-privado", "requisicao_5xx", "api", 503, time.Millisecond},
		{"lenta", "/midia/marcador-privado", "requisicao_lenta", "midia", 200, 2 * time.Second},
		{"erro lento", "/outro/marcador-privado", "requisicao_5xx", "outros", 500, 3 * time.Second},
		{"cliente", "/readyz", "", "", 404, time.Millisecond},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var logs bytes.Buffer
			logger := slog.New(slog.NewJSONHandler(&logs, nil))
			start := time.Unix(100, 0)
			calls := 0
			now := func() time.Time {
				calls++
				if calls == 1 {
					return start
				}
				return start.Add(tc.elapsed)
			}
			next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.status)
				_, _ = w.Write([]byte("corpo-privado"))
			})
			req := httptest.NewRequest("GET", tc.path+"?token=consulta-privada", nil)
			req.Header.Set("Authorization", "cabecalho-privado")
			rec := httptest.NewRecorder()
			diagnostics(next, logger, now, 2*time.Second).ServeHTTP(rec, req)
			if rec.Code != tc.status || rec.Body.String() != "corpo-privado" {
				t.Fatalf("resposta alterada: %d %s", rec.Code, rec.Body.String())
			}
			if tc.event == "" {
				if logs.Len() != 0 {
					t.Fatalf("log de rotina: %s", logs.String())
				}
				return
			}
			if strings.Contains(logs.String(), "privad") || strings.Contains(logs.String(), "token") {
				t.Fatalf("dados privados no log: %s", logs.String())
			}
			var entry struct {
				Message string `json:"msg"`
				Code    int    `json:"codigo"`
				Millis  int64  `json:"duracao_ms"`
				Group   string `json:"grupo"`
			}
			if err := json.Unmarshal(logs.Bytes(), &entry); err != nil {
				t.Fatal(err)
			}
			if entry.Message != tc.event || entry.Code != tc.status || entry.Millis != tc.elapsed.Milliseconds() || entry.Group != tc.group {
				t.Fatalf("diagnóstico inesperado: %+v", entry)
			}
		})
	}
}

func TestOperationGroupsAreFixed(t *testing.T) {
	for path, want := range map[string]string{
		"/healthz": "saude", "/readyz": "prontidao", "/v1/me": "acesso",
		"/v1/academias/segredo/aulas/segredo": "agenda",
		"/v1/academias/segredo/planos":        "financeiro",
		"/v1/academias/segredo/treinos":       "treinos",
		"/v1/academias/segredo/segredo":       "api",
		"/midia/segredo":                      "midia", "/mercadopago/webhook": "pagamento",
		"/segredo": "outros",
	} {
		if got := operationGroup(path); got != want {
			t.Errorf("grupo = %q, esperado %q", got, want)
		}
	}
}

func TestDiagnosticsStreaming(t *testing.T) {
	var logs bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&logs, nil))
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusAccepted)
		_, _ = w.Write([]byte("primeiro\n"))
		if err := http.NewResponseController(w).Flush(); err != nil {
			t.Fatal(err)
		}
		if flusher, ok := w.(http.Flusher); !ok {
			t.Fatal("Flusher indisponível")
		} else {
			flusher.Flush()
		}
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("segundo\n"))
	})
	rec := httptest.NewRecorder()
	Diagnostics(next, logger).ServeHTTP(rec, httptest.NewRequest("GET", "/v1/stream", nil))
	if rec.Code != 202 || !rec.Flushed || rec.Body.String() != "primeiro\nsegundo\n" || logs.Len() != 0 {
		t.Fatalf("stream alterado: %d %v %s %s", rec.Code, rec.Flushed, rec.Body.String(), logs.String())
	}
}

func TestDiagnosticsRethrowsPanicWithoutPrivateData(t *testing.T) {
	var logs bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&logs, nil))
	next := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic("erro-privado") })
	defer func() {
		if got := recover(); got != "erro-privado" {
			t.Fatalf("pânico alterado: %v", got)
		}
		if !strings.Contains(logs.String(), "requisicao_5xx") || strings.Contains(logs.String(), "privado") {
			t.Fatalf("log inseguro ou ausente: %s", logs.String())
		}
	}()
	Diagnostics(next, logger).ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/v1/segredo", nil))
}

type failingResponse struct{ *httptest.ResponseRecorder }

func (f failingResponse) Write([]byte) (int, error) {
	return 0, errors.New("erro-privado-do-cliente")
}

func TestResponseErrorDoesNotLogPrivateData(t *testing.T) {
	var logs bytes.Buffer
	previous := slog.Default()
	slog.SetDefault(slog.New(slog.NewJSONHandler(&logs, nil)))
	defer slog.SetDefault(previous)
	web.JSON(failingResponse{httptest.NewRecorder()}, 200, map[string]string{"segredo": "corpo-privado"})
	if !strings.Contains(logs.String(), "falha_resposta_json") || strings.Contains(logs.String(), "privado") {
		t.Fatalf("log de resposta inseguro ou ausente: %s", logs.String())
	}
}
