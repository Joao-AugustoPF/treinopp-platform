package agenda

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type handlers struct{ repositorio }

func Register(mux *http.ServeMux, db *sql.DB) {
	h := handlers{repositorio{db: db}}
	registrarDisponibilidade(mux, h)
	registrarCentral(mux, h)
	mux.HandleFunc("GET /v1/academias/{id}/locais-aula", h.listarLocais)
	mux.HandleFunc("POST /v1/academias/{id}/locais-aula", h.cadastrarLocal)
	mux.HandleFunc("POST /v1/academias/{id}/aulas", h.criarAula)
	mux.HandleFunc("GET /v1/academias/{id}/aulas", h.listarAulas)
	mux.HandleFunc("GET /v1/academias/{id}/aulas/{aulaId}", h.obterAula)
	mux.HandleFunc("PUT /v1/academias/{id}/aulas/{aulaId}", h.alterarAula)
	mux.HandleFunc("DELETE /v1/academias/{id}/aulas/{aulaId}", h.cancelarAula)
	mux.HandleFunc("POST /v1/academias/{id}/aulas/{aulaId}/reservas", h.reservar)
	mux.HandleFunc("GET /v1/academias/{id}/aulas/{aulaId}/reservas", h.listarReservas)
	mux.HandleFunc("DELETE /v1/academias/{id}/reservas/{reservaId}", h.cancelar)
	mux.HandleFunc("PUT /v1/academias/{id}/reservas/{reservaId}/presenca", h.confirmarPresenca)
}

func idDaRota(w http.ResponseWriter, r *http.Request, campo string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue(campo), 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, http.StatusBadRequest, "id_invalido", "Identificador inválido.")
		return 0, false
	}
	return id, true
}

func responderErro(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	var estado interface{ SQLState() string }
	switch {
	case errors.Is(err, errAusente):
		web.Error(w, http.StatusNotFound, "nao_encontrado", "Recurso não encontrado.")
	case errors.Is(err, errNegado):
		web.Error(w, http.StatusForbidden, "acesso_negado", "Acesso negado.")
	case errors.Is(err, errConflito), errors.As(err, &estado) && estado.SQLState() == "23P01":
		web.Error(w, http.StatusConflict, "conflito", "Operação em conflito com a agenda.")
	default:
		web.Error(w, http.StatusInternalServerError, "erro_interno", "Erro interno.")
	}
	return true
}

func (h handlers) criarAula(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	var entrada aulaEntrada
	if !web.Decode(w, r, &entrada) {
		return
	}
	if !entrada.validar() {
		web.Error(w, http.StatusBadRequest, "aula_invalida", "Dados da aula inválidos.")
		return
	}
	id, err := h.repositorio.criarAula(r.Context(), academia, usuario, entrada)
	if !responderErro(w, err) {
		web.JSON(w, http.StatusCreated, struct {
			ID int64 `json:"id"`
		}{id})
	}
}

func (h handlers) listarAulas(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	query := r.URL.Query()
	inicio, fim, valido := intervalo(query.Get("inicio"), query.Get("fim"))
	if len(query["inicio"]) != 1 || len(query["fim"]) != 1 || !valido {
		web.Error(w, http.StatusBadRequest, "intervalo_invalido", "Intervalo inválido.")
		return
	}
	f := filtrosAula{inicio: inicio, fim: fim, q: strings.TrimSpace(query.Get("q")), tipo: query.Get("tipo"), status: query.Get("status")}
	for _, campo := range []string{"q", "tipo", "status", "treinadorId", "proximas"} {
		if len(query[campo]) > 1 {
			web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
			return
		}
	}
	if !utf8.ValidString(f.q) || utf8.RuneCountInString(f.q) > 160 || strings.ContainsRune(f.q, '\x00') ||
		(query.Has("tipo") && !tipoValido(f.tipo)) || (query.Has("status") && !statusValido(f.status)) {
		web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
		return
	}
	if query.Has("proximas") {
		switch query.Get("proximas") {
		case "true":
			f.proximas = true
		case "false":
			f.proximas = false
		default:
			web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
			return
		}
	}
	if query.Has("treinadorId") {
		var err error
		f.treinador, err = strconv.ParseInt(query.Get("treinadorId"), 10, 64)
		if err != nil || f.treinador <= 0 {
			web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
			return
		}
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	itens, total, err := h.repositorio.listarAulas(r.Context(), academia, f, page, size)
	if !responderErro(w, err) {
		web.JSON(w, http.StatusOK, struct {
			Items []aula `json:"items"`
			Total int64  `json:"total"`
		}{itens, total})
	}
}

func (h handlers) obterAula(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	a, err := h.repositorio.obterAula(r.Context(), academia, id)
	if !responderErro(w, err) {
		web.JSON(w, http.StatusOK, a)
	}
}

func (h handlers) alterarAula(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	var entrada aulaEntrada
	if !web.Decode(w, r, &entrada) {
		return
	}
	if !entrada.validar() {
		web.Error(w, http.StatusBadRequest, "aula_invalida", "Dados da aula inválidos.")
		return
	}
	if responderErro(w, h.repositorio.alterarAula(r.Context(), academia, usuario, id, entrada)) {
		return
	}
	h.responderAula(w, r, academia, id)
}

func (h handlers) cancelarAula(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	if responderErro(w, h.repositorio.cancelarAula(r.Context(), academia, usuario, id)) {
		return
	}
	h.responderAula(w, r, academia, id)
}

func (h handlers) responderAula(w http.ResponseWriter, r *http.Request, academia, id int64) {
	a, err := h.repositorio.obterAula(r.Context(), academia, id)
	if !responderErro(w, err) {
		web.JSON(w, http.StatusOK, a)
	}
}

func (h handlers) reservar(w http.ResponseWriter, r *http.Request) {
	if acesso.UserID(r) == 0 {
		web.Error(w, http.StatusUnauthorized, "nao_autenticado", "Autenticação necessária.")
		return
	}
	var entrada struct {
		AlunoID *int64 `json:"alunoId"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	if entrada.AlunoID != nil && *entrada.AlunoID <= 0 {
		web.Error(w, http.StatusBadRequest, "aluno_invalido", "Aluno inválido.")
		return
	}
	var academia, usuario int64
	var ok bool
	if entrada.AlunoID == nil {
		academia, usuario, ok = acesso.Require(w, r, h.db, "aluno")
	} else {
		academia, usuario, ok = acesso.Require(w, r, h.db, "admin", "recepcao")
	}
	if !ok {
		return
	}
	aulaID, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	chave, ok := chaveIdempotencia(r)
	if !ok {
		web.Error(w, http.StatusBadRequest, "chave_invalida", "Chave de idempotência inválida.")
		return
	}
	id, repetida, err := h.repositorio.reservar(r.Context(), academia, usuario, aulaID, entrada.AlunoID, chave)
	if responderErro(w, err) {
		return
	}
	status := http.StatusCreated
	if repetida {
		status = http.StatusOK
	}
	web.JSON(w, status, struct {
		ID int64 `json:"id"`
	}{id})
}

func (h handlers) listarReservas(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao", "treinador")
	if !ok {
		return
	}
	aulaID, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	itens, total, err := h.repositorio.listarReservas(r.Context(), academia, usuario, aulaID, page, size)
	if !responderErro(w, err) {
		web.JSON(w, http.StatusOK, struct {
			Items []reserva `json:"items"`
			Total int64     `json:"total"`
		}{itens, total})
	}
}

func (h handlers) cancelar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao", "aluno")
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "reservaId")
	if !ok {
		return
	}
	if !responderErro(w, h.repositorio.cancelar(r.Context(), academia, usuario, id)) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h handlers) confirmarPresenca(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao", "treinador")
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "reservaId")
	if !ok {
		return
	}
	if !responderErro(w, h.repositorio.confirmarPresenca(r.Context(), academia, usuario, id)) {
		w.WriteHeader(http.StatusNoContent)
	}
}
