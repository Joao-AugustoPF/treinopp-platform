package mercadopago

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

func responder(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errDados):
		web.Error(w, 400, "dados_invalidos", "Dados inválidos.")
	case errors.Is(err, errAcesso):
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
	case errors.Is(err, errAssinatura):
		web.Error(w, 401, "nao_autenticado", "Assinatura inválida.")
	case errors.Is(err, sql.ErrNoRows):
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
	case errors.Is(err, errConflito):
		web.Error(w, 409, "conflito", "Operação em conflito.")
	case errors.Is(err, errIndisponivel):
		web.Error(w, 503, "indisponivel", "Mercado Pago indisponível.")
	default:
		web.Error(w, 500, "erro_interno", "Erro interno.")
	}
}

func (s *Service) Register(mux *http.ServeMux, db *sql.DB) {
	s.registrarRecorrencia(mux, db)
	admin := func(w http.ResponseWriter, r *http.Request) (int64, int64, bool) {
		return acesso.Require(w, r, db, "admin")
	}
	mux.HandleFunc("GET /v1/academias/{id}/mercadopago", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := admin(w, r)
		if !ok {
			return
		}
		v, err := s.status(r.Context(), db, a)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
	mux.HandleFunc("POST /v1/academias/{id}/mercadopago/conectar", func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := admin(w, r)
		if !ok {
			return
		}
		if r.ContentLength != 0 {
			responder(w, errDados)
			return
		}
		v, err := s.autorizar(r.Context(), db, a, u)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
	mux.HandleFunc("POST /v1/academias/{id}/mercadopago/callback", func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := admin(w, r)
		if !ok {
			return
		}
		var input struct {
			Code  string `json:"code"`
			State string `json:"state"`
		}
		if !web.Decode(w, r, &input) {
			return
		}
		if err := s.conectar(r.Context(), db, a, u, input.Code, input.State); err != nil {
			responder(w, err)
			return
		}
		w.WriteHeader(204)
	})
	mux.HandleFunc("DELETE /v1/academias/{id}/mercadopago", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := admin(w, r)
		if !ok {
			return
		}
		if err := s.desconectar(r.Context(), db, a); err != nil {
			responder(w, err)
			return
		}
		w.WriteHeader(204)
	})
	mux.HandleFunc("POST /v1/academias/{id}/mensalidades/{mensalidadeId}/checkout", func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db)
		if !ok {
			return
		}
		if r.ContentLength != 0 {
			responder(w, errDados)
			return
		}
		id, err := strconv.ParseInt(r.PathValue("mensalidadeId"), 10, 64)
		if err != nil || id <= 0 {
			responder(w, errDados)
			return
		}
		v, err := s.checkout(r.Context(), db, a, id, u)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
}
