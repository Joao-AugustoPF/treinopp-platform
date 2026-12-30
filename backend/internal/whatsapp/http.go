package whatsapp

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
	case errors.Is(err, errIndisponivel), errors.Is(err, errRecusado):
		web.Error(w, 503, "indisponivel", "WhatsApp indisponível.")
	default:
		web.Error(w, 500, "erro_interno", "Erro interno.")
	}
}

func (s *Servico) Registrar(privado, publico *http.ServeMux, db *sql.DB) {
	admin := func(w http.ResponseWriter, r *http.Request) (int64, int64, bool) {
		return acesso.Require(w, r, db, "admin")
	}
	const base = "/v1/academias/{id}/whatsapp"
	privado.HandleFunc("GET "+base, func(w http.ResponseWriter, r *http.Request) {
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
	privado.HandleFunc("PUT "+base, func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := admin(w, r)
		if !ok {
			return
		}
		var entrada configuracao
		if !web.Decode(w, r, &entrada) {
			return
		}
		v, err := s.conectar(r.Context(), db, a, entrada)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
	privado.HandleFunc("DELETE "+base, func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := admin(w, r)
		if !ok {
			return
		}
		if r.ContentLength != 0 {
			responder(w, errDados)
			return
		}
		if err := s.desconectar(r.Context(), db, a); err != nil {
			responder(w, err)
			return
		}
		w.WriteHeader(204)
	})
	privado.HandleFunc("POST "+base+"/evolution", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := admin(w, r)
		if !ok {
			return
		}
		if r.ContentLength != 0 {
			responder(w, errDados)
			return
		}
		v, err := s.parearEvolution(r.Context(), db, a)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	})
	privado.HandleFunc("POST "+base+"/conversas/{conversaId}/mensagens", func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db, "admin", "recepcao", "treinador")
		if !ok {
			return
		}
		conversa, err := strconv.ParseInt(r.PathValue("conversaId"), 10, 64)
		chaves := r.Header.Values("Idempotency-Key")
		if err != nil || conversa <= 0 || len(chaves) != 1 || !chaveValida(chaves[0]) {
			responder(w, errDados)
			return
		}
		var entrada struct {
			Texto string `json:"texto"`
		}
		if !web.Decode(w, r, &entrada) {
			return
		}
		m, err := s.enviarTexto(r.Context(), db, a, conversa, u, chaves[0], entrada.Texto)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, m)
	})
	publico.HandleFunc("GET /whatsapp/webhook", s.desafio)
	publico.HandleFunc("POST /whatsapp/webhook", func(w http.ResponseWriter, r *http.Request) { s.receber(w, r, db) })
	publico.HandleFunc("POST /whatsapp/evolution/webhook/{id}", func(w http.ResponseWriter, r *http.Request) {
		s.receberEvolution(w, r, db)
	})
}
