package mercadopago

import (
	"database/sql"
	"net/http"
	"strconv"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

func (s *Service) registrarRecorrencia(mux *http.ServeMux, db *sql.DB) {
	identificar := func(w http.ResponseWriter, r *http.Request) (int64, int64, int64, bool) {
		academia, usuario, ok := acesso.Require(w, r, db)
		if !ok {
			return 0, 0, 0, false
		}
		id, err := strconv.ParseInt(r.PathValue("assinaturaId"), 10, 64)
		if err != nil || id <= 0 {
			responder(w, errDados)
			return 0, 0, 0, false
		}
		if r.ContentLength != 0 {
			responder(w, errDados)
			return 0, 0, 0, false
		}
		return academia, id, usuario, true
	}
	mux.HandleFunc("GET /v1/academias/{id}/assinaturas/{assinaturaId}/recorrencia", func(w http.ResponseWriter, r *http.Request) {
		a, id, u, ok := identificar(w, r)
		if !ok {
			return
		}
		v, err := s.consultarRecorrencia(r.Context(), db, a, id, u)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
	mux.HandleFunc("POST /v1/academias/{id}/assinaturas/{assinaturaId}/recorrencia", func(w http.ResponseWriter, r *http.Request) {
		a, id, u, ok := identificar(w, r)
		if !ok {
			return
		}
		v, err := s.iniciarRecorrencia(r.Context(), db, a, id, u)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
	mux.HandleFunc("DELETE /v1/academias/{id}/assinaturas/{assinaturaId}/recorrencia", func(w http.ResponseWriter, r *http.Request) {
		a, id, u, ok := identificar(w, r)
		if !ok {
			return
		}
		if err := s.cancelarRecorrencia(r.Context(), db, a, id, u); err != nil {
			responder(w, err)
			return
		}
		w.WriteHeader(204)
	})
}
