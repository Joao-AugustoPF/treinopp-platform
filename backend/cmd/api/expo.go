package main

import (
	"net/http"
	"strings"
)

// A prévia web do Expo usa uma origem de desenvolvimento distinta.
// O painel usa seu próprio BFF e o app nativo não depende de CORS.
func expoWeb(next http.Handler, preview bool) http.Handler {
	if !preview {
		return next
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/v1/") {
			w.Header().Add("Vary", "Origin")
			const origin = "http://127.0.0.1:8082"
			if r.Header.Get("Origin") == origin {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				if r.Method == http.MethodOptions && r.Header.Get("Access-Control-Request-Method") != "" {
					w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
					w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH")
					w.WriteHeader(http.StatusNoContent)
					return
				}
			}
		}
		next.ServeHTTP(w, r)
	})
}
