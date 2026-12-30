package httpapi

import (
	"context"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

const readinessTimeout = time.Second

// Pinger é a operação de banco necessária para verificar a prontidão.
type Pinger interface {
	PingContext(context.Context) error
}

func NewHandler(db Pinger) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/healthz" && r.URL.Path != "/readyz" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
			return
		}
		if r.URL.Path == "/readyz" {
			ctx, cancel := context.WithTimeout(r.Context(), readinessTimeout)
			defer cancel()
			if db == nil || ctx.Err() != nil || db.PingContext(ctx) != nil || ctx.Err() != nil {
				web.JSON(w, http.StatusServiceUnavailable, map[string]string{"status": "indisponivel"})
				return
			}
		}
		web.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
}
