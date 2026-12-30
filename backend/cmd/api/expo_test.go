package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestExpoWeb(t *testing.T) {
	const preview = "http://127.0.0.1:8082"
	for _, tt := range []struct {
		enabled      bool
		origin, path string
		status       int
	}{
		{true, preview, "/v1/me", 204},
		{true, preview + ".example.org", "/v1/me", 404},
		{false, preview, "/v1/me", 404},
		{true, preview, "/healthz", 404},
	} {
		r := httptest.NewRequest(http.MethodOptions, tt.path, nil)
		r.Header.Set("Origin", tt.origin)
		r.Header.Set("Access-Control-Request-Method", "GET")
		w := httptest.NewRecorder()
		expoWeb(http.NotFoundHandler(), tt.enabled).ServeHTTP(w, r)
		want := ""
		if tt.status == 204 {
			want = preview
		}
		if w.Code != tt.status || w.Header().Get("Access-Control-Allow-Origin") != want || w.Header().Get("Access-Control-Allow-Credentials") != "" {
			t.Errorf("%v: %v", tt, w.Result())
		}
	}
}
