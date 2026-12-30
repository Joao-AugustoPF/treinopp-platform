package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"
)

func TestHealthRoutes(t *testing.T) {
	handler := NewHandler(nil)
	for _, tc := range []struct {
		method string
		path   string
		status int
	}{
		{http.MethodGet, "/healthz", http.StatusOK},
		{http.MethodPost, "/healthz", http.StatusMethodNotAllowed},
		{http.MethodGet, "/inexistente", http.StatusNotFound},
	} {
		t.Run(tc.method+" "+tc.path, func(t *testing.T) {
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.path, nil))
			if rec.Code != tc.status {
				t.Fatalf("status = %d, esperado %d", rec.Code, tc.status)
			}
			if tc.status == http.StatusOK {
				if got := rec.Header().Get("Content-Type"); got != "application/json" {
					t.Fatalf("Content-Type = %q", got)
				}
				var body map[string]string
				if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
					t.Fatal(err)
				}
				if !reflect.DeepEqual(body, map[string]string{"status": "ok"}) {
					t.Fatalf("corpo inesperado: %v", body)
				}
			}
			if tc.status == http.StatusMethodNotAllowed {
				if !strings.Contains(rec.Header().Get("Allow"), http.MethodGet) {
					t.Fatal("Allow deve incluir GET")
				}
			}
		})
	}
}

type pingFunc func(context.Context) error

func (f pingFunc) PingContext(ctx context.Context) error { return f(ctx) }

func TestReadiness(t *testing.T) {
	for _, tc := range []struct {
		name   string
		ping   Pinger
		status int
		body   string
	}{
		{"sem banco", nil, 503, `{"status":"indisponivel"}`},
		{"disponível", pingFunc(func(ctx context.Context) error {
			deadline, ok := ctx.Deadline()
			if !ok || time.Until(deadline) > readinessTimeout {
				t.Error("ping sem limite curto")
			}
			return nil
		}), 200, `{"status":"ok"}`},
		{"indisponível", pingFunc(func(context.Context) error {
			return errors.New("segredo-do-banco")
		}), 503, `{"status":"indisponivel"}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			NewHandler(tc.ping).ServeHTTP(rec, httptest.NewRequest("GET", "/readyz", nil))
			if rec.Code != tc.status || strings.TrimSpace(rec.Body.String()) != tc.body ||
				rec.Header().Get("Content-Type") != "application/json" || rec.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("resposta inesperada: %d %v %s", rec.Code, rec.Header(), rec.Body.String())
			}
		})
	}
}

func TestReadinessCancellationAndMethods(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	called := false
	handler := NewHandler(pingFunc(func(context.Context) error { called = true; return nil }))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest("GET", "/readyz", nil).WithContext(ctx))
	if rec.Code != 503 || called {
		t.Fatalf("requisição cancelada: status %d, ping %v", rec.Code, called)
	}
	for _, path := range []string{"/healthz", "/readyz"} {
		rec = httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest("HEAD", path, nil))
		if rec.Code != 405 || rec.Header().Get("Allow") != "GET" || rec.Header().Get("Cache-Control") != "no-store" || rec.Header().Get("Content-Type") == "" {
			t.Fatalf("método %s: %d %v", path, rec.Code, rec.Header())
		}
	}
	ctx, cancel = context.WithCancel(context.Background())
	defer cancel()
	handler = NewHandler(pingFunc(func(context.Context) error { cancel(); return nil }))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest("GET", "/readyz", nil).WithContext(ctx))
	if rec.Code != 503 {
		t.Fatalf("cancelamento durante ping: %d", rec.Code)
	}
}

func TestReadinessRespectsDeadline(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
	defer cancel()
	handler := NewHandler(pingFunc(func(ctx context.Context) error {
		<-ctx.Done()
		return ctx.Err()
	}))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest("GET", "/readyz", nil).WithContext(ctx))
	if rec.Code != 503 || !strings.Contains(rec.Body.String(), "indisponivel") {
		t.Fatalf("prazo excedido: %d %s", rec.Code, rec.Body.String())
	}
}
