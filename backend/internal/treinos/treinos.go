package treinos

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/web"
)

type prescricao struct {
	ExercicioID      int64  `json:"exercicioId"`
	Series           int    `json:"series"`
	Repeticoes       int    `json:"repeticoes"`
	PesoGramas       int    `json:"pesoGramas"`
	DescansoSegundos int    `json:"descansoSegundos"`
	Orientacoes      string `json:"orientacoes"`
	EquipamentoID    *int64 `json:"equipamentoId,omitempty"`
}

type modelo struct {
	Nome              string       `json:"nome"`
	Exercicios        []prescricao `json:"exercicios"`
	Tipo              string       `json:"tipo"`
	FrequenciaSemanal int          `json:"frequenciaSemanal"`
	Orientacoes       string       `json:"orientacoes"`
}

func (m *modelo) valido() bool {
	m.Nome = strings.TrimSpace(m.Nome)
	m.Tipo = strings.TrimSpace(m.Tipo)
	m.Orientacoes = strings.TrimSpace(m.Orientacoes)
	if !textoValido(m.Nome, 160) || !textoOpcional(m.Tipo, 80) || !textoOpcional(m.Orientacoes, 4000) ||
		m.FrequenciaSemanal < 0 || m.FrequenciaSemanal > 7 || len(m.Exercicios) == 0 || len(m.Exercicios) > 100 {
		return false
	}
	vistos := make(map[int64]bool)
	for _, e := range m.Exercicios {
		if e.ExercicioID <= 0 || vistos[e.ExercicioID] || !cargaValida(e.Repeticoes, e.PesoGramas) || e.Series < 1 || e.Series > 100 ||
			e.DescansoSegundos < 0 || e.DescansoSegundos > 3600 || !textoOpcional(e.Orientacoes, 4000) || (e.EquipamentoID != nil && *e.EquipamentoID <= 0) {
			return false
		}
		vistos[e.ExercicioID] = true
	}
	return true
}

func textoOpcional(s string, limite int) bool {
	return utf8.ValidString(s) && utf8.RuneCountInString(s) <= limite && !strings.ContainsRune(s, '\x00')
}

func textoValido(s string, limite int) bool {
	n := utf8.RuneCountInString(s)
	return n > 0 && n <= limite && !strings.ContainsRune(s, '\x00')
}

func cargaValida(repeticoes, peso int) bool {
	return repeticoes >= 1 && repeticoes <= 1000 && peso >= 0 && peso <= 2000000
}

func idRota(w http.ResponseWriter, r *http.Request, chave string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue(chave), 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, 400, "id_invalido", "Identificador inválido.")
		return 0, false
	}
	return id, true
}

var errAusente = errors.New("recurso ausente")
var errConflito = errors.New("conflito")
var errNegado = errors.New("acesso negado")
var errDados = errors.New("dados inválidos")

func responderErro(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errAusente), errors.Is(err, sql.ErrNoRows):
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado nesta academia.")
	case errors.Is(err, errNegado):
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
	case errors.Is(err, errDados):
		web.Error(w, 400, "dados_invalidos", "Dados inválidos.")
	case errors.Is(err, errConflito):
		web.Error(w, 409, "conflito", "Operação em conflito.")
	default:
		var estado interface{ SQLState() string }
		if errors.As(err, &estado) {
			switch estado.SQLState() {
			case "23505", "23P01":
				web.Error(w, 409, "conflito", "Operação em conflito.")
				return
			case "23503":
				web.Error(w, 404, "nao_encontrado", "Recurso não encontrado nesta academia.")
				return
			}
		}
		web.Error(w, 500, "erro_interno", "Não foi possível concluir a operação.")
	}
}

func Register(mux *http.ServeMux, db *sql.DB, inteligencia *ia.Servico) {
	a := &api{db: db, inteligencia: inteligencia}
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/triagem", a.triagemAluno)
	mux.HandleFunc("POST /v1/academias/{id}/alunos/{alunoId}/triagem", a.triagemAluno)
	mux.HandleFunc("GET /v1/academias/{id}/minha-triagem", a.minhaTriagem)
	mux.HandleFunc("POST /v1/academias/{id}/minha-triagem", a.minhaTriagem)
	mux.HandleFunc("POST /v1/academias/{id}/alunos/{alunoId}/treino-individual", a.treinoIndividual)
	mux.HandleFunc("POST /v1/academias/{id}/modelos-treino", a.criarModelo)
	mux.HandleFunc("PUT /v1/academias/{id}/modelos-treino/{modeloId}", a.editarModelo)
	mux.HandleFunc("GET /v1/academias/{id}/modelos-treino", a.listarModelos)
	mux.HandleFunc("GET /v1/academias/{id}/modelos-treino/{modeloId}", a.detalharModelo)
	mux.HandleFunc("DELETE /v1/academias/{id}/modelos-treino/{modeloId}", a.arquivarModelo)
	mux.HandleFunc("GET /v1/academias/{id}/equipamentos-treino/catalogo", a.catalogoEquipamentos)
	mux.HandleFunc("POST /v1/academias/{id}/equipamentos-treino/catalogo", a.adicionarEquipamentos)
	mux.HandleFunc("POST /v1/academias/{id}/equipamentos-treino", a.criarEquipamento)
	mux.HandleFunc("GET /v1/academias/{id}/equipamentos-treino", a.listarEquipamentos)
	mux.HandleFunc("PUT /v1/academias/{id}/equipamentos-treino/{equipamentoId}", a.editarEquipamento)
	mux.HandleFunc("DELETE /v1/academias/{id}/equipamentos-treino/{equipamentoId}", a.arquivarEquipamento)
	mux.HandleFunc("POST /v1/academias/{id}/treinos", a.atribuir)
	mux.HandleFunc("GET /v1/academias/{id}/treinos/{treinoId}", a.detalhar)
	mux.HandleFunc("PUT /v1/academias/{id}/treinos/{treinoId}", a.editarTreino)
	mux.HandleFunc("POST /v1/academias/{id}/treinos/{treinoId}/conclusao", a.concluirTreino)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/treinos", a.listarTreinos)
	mux.HandleFunc("POST /v1/academias/{id}/treinos/{treinoId}/series", a.registrarSerie)
	mux.HandleFunc("POST /v1/academias/{id}/avaliacoes", a.criarAvaliacao)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/avaliacoes", a.listarAvaliacoes)
	mux.HandleFunc("DELETE /v1/academias/{id}/avaliacoes/{avaliacaoId}", a.cancelarAvaliacao)
	mux.HandleFunc("PUT /v1/academias/{id}/avaliacoes/{avaliacaoId}", a.reagendarAvaliacao)
}

type api struct {
	db           *sql.DB
	inteligencia *ia.Servico
}

func (a *api) membro(w http.ResponseWriter, r *http.Request, papeis ...string) (int64, int64, bool) {
	return acesso.Require(w, r, a.db, papeis...)
}

func criado(w http.ResponseWriter, id int64) {
	web.JSON(w, 201, map[string]int64{"id": id})
}
