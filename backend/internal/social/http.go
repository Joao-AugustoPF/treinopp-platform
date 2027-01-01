package social

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"

	"treinopp/backend/internal/web"
)

type handlers struct{ db *sql.DB }

// Register registra as operações sociais e de progresso da academia.
func Register(mux *http.ServeMux, db *sql.DB) {
	h := handlers{db}
	mux.HandleFunc("GET /v1/academias/{id}/perfil", h.perfil)
	mux.HandleFunc("PATCH /v1/academias/{id}/perfil", h.alterarPerfil)
	mux.HandleFunc("GET /v1/academias/{id}/comunidade/publicacoes", h.feed)
	mux.HandleFunc("POST /v1/academias/{id}/comunidade/publicacoes", h.publicar)
	mux.HandleFunc("GET /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}", h.detalhe)
	mux.HandleFunc("GET /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/comentarios", h.comentarios)
	mux.HandleFunc("POST /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/comentarios", h.comentar)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/comentarios/{comentarioId}", h.apagarComentario)
	mux.HandleFunc("PUT /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/comentarios/{comentarioId}/denuncia", h.denunciarComentario)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/comentarios/{comentarioId}/denuncia", h.revisarComentario)
	mux.HandleFunc("PATCH /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}", h.editar)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}", h.excluir)
	mux.HandleFunc("PUT /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/curtida", h.curtida)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/curtida", h.curtida)
	mux.HandleFunc("PUT /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/denuncia", h.denunciar)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/publicacoes/{publicacaoId}/denuncia", h.revisar)
	mux.HandleFunc("GET /v1/academias/{id}/comunidade/bloqueios", h.bloqueios)
	mux.HandleFunc("PUT /v1/academias/{id}/comunidade/bloqueios/{usuarioId}", h.bloquear)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/bloqueios/{usuarioId}", h.desbloquear)
	mux.HandleFunc("GET /v1/academias/{id}/comunidade/treinadores", h.treinadores)
	mux.HandleFunc("PUT /v1/academias/{id}/comunidade/treinadores/{treinadorId}/seguimento", h.seguimento)
	mux.HandleFunc("DELETE /v1/academias/{id}/comunidade/treinadores/{treinadorId}/seguimento", h.seguimento)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/metricas", h.metricas)
	mux.HandleFunc("POST /v1/academias/{id}/alunos/{alunoId}/metricas", h.criarMetrica)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/avaliacoes-fisicas", h.avaliacoes)
	mux.HandleFunc("POST /v1/academias/{id}/alunos/{alunoId}/avaliacoes-fisicas", h.criarAvaliacao)
}

func idRota(w http.ResponseWriter, r *http.Request, nome string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue(nome), 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, 400, "id_invalido", "Identificador inválido.")
		return 0, false
	}
	return id, true
}

func falha(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	var estado interface{ SQLState() string }
	if errors.As(err, &estado) && estado.SQLState() == "23503" {
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
		return true
	}
	switch err {
	case sql.ErrNoRows:
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
	case errNegado:
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
	case errConflito:
		web.Error(w, 409, "conflito", "Operação em conflito com o estado atual.")
	default:
		web.Error(w, 500, "erro_interno", "Erro interno.")
	}
	return true
}

type erroSocial string

func (e erroSocial) Error() string { return string(e) }

const (
	errNegado   erroSocial = "acesso negado"
	errConflito erroSocial = "conflito"
)
