package cadastro

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type handlers struct{ repositorio }

func Register(mux *http.ServeMux, db *sql.DB) {
	h := handlers{repositorio{db: db}}
	mux.HandleFunc("POST /v1/academias", h.criarAcademia)
	mux.HandleFunc("GET /v1/academias/{id}", h.buscarAcademia)
	mux.HandleFunc("PUT /v1/academias/{id}", h.atualizarAcademia)
	mux.HandleFunc("PUT /v1/academias/{id}/capa", h.atualizarCapa)
	mux.HandleFunc("POST /v1/academias/{id}/alunos", h.criarAluno)
	mux.HandleFunc("GET /v1/academias/{id}/alunos", h.listarAlunos)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}", h.buscarAluno)
	mux.HandleFunc("PUT /v1/academias/{id}/alunos/{alunoId}", h.atualizarAluno)
	mux.HandleFunc("DELETE /v1/academias/{id}/alunos/{alunoId}", h.inativarAluno)
	mux.HandleFunc("POST /v1/academias/{id}/alunos/{alunoId}/convites", h.emitirConvite)
	mux.HandleFunc("POST /v1/convites/aceitar", h.aceitarConvite)
}

func usuarioAutenticado(w http.ResponseWriter, r *http.Request) (int64, bool) {
	usuario := acesso.UserID(r)
	if usuario == 0 {
		web.Error(w, http.StatusUnauthorized, "nao_autenticado", "Autenticação necessária.")
		return 0, false
	}
	return usuario, true
}

func (h handlers) criarAcademia(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioAutenticado(w, r)
	if !ok {
		return
	}
	var dados novaAcademia
	if !web.Decode(w, r, &dados) {
		return
	}
	if !validarNovaAcademia(&dados) {
		web.Error(w, http.StatusBadRequest, "academia_invalida", "Nome ou fuso inválido.")
		return
	}
	academia, err := h.repositorio.criarAcademia(r.Context(), usuario, dados)
	if responderErro(w, err) {
		return
	}
	web.JSON(w, http.StatusCreated, academia)
}

func (h handlers) buscarAcademia(w http.ResponseWriter, r *http.Request) {
	academiaID, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	academia, err := h.repositorio.buscarAcademia(r.Context(), academiaID)
	if responderErro(w, err) {
		return
	}
	web.JSON(w, http.StatusOK, academia)
}

func (h handlers) atualizarAcademia(w http.ResponseWriter, r *http.Request) {
	id, _, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	var dados dadosAcademia
	if !web.Decode(w, r, &dados) {
		return
	}
	if !validarAcademia(&dados) {
		web.Error(w, 400, "academia_invalida", "Dados da academia inválidos.")
		return
	}
	if !responderErro(w, h.repositorio.atualizarAcademia(r.Context(), id, dados)) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h handlers) atualizarCapa(w http.ResponseWriter, r *http.Request) {
	id, usuario, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	var dados struct {
		CapaID     json.RawMessage `json:"capaId"`
		AnteriorID *int64          `json:"anteriorId"`
	}
	if !web.Decode(w, r, &dados) {
		return
	}
	var nova *int64
	if json.Unmarshal(dados.CapaID, &nova) != nil || (nova != nil && *nova < 1) || (dados.AnteriorID != nil && *dados.AnteriorID < 1) {
		web.Error(w, 400, "capa_invalida", "Informe a imagem ou escolha a capa padrão.")
		return
	}
	if !responderErro(w, h.repositorio.salvarCapa(r.Context(), id, usuario, dados.AnteriorID, nova)) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h handlers) criarAluno(w http.ResponseWriter, r *http.Request) {
	academiaID, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	var entrada entradaAluno
	if !web.Decode(w, r, &entrada) {
		return
	}
	foto, ok := entrada.foto()
	if !ok {
		web.Error(w, 400, "aluno_invalido", "Foto inválida.")
		return
	}
	dados := entrada.dadosAluno
	academia, err := h.repositorio.buscarAcademia(r.Context(), academiaID)
	if responderErro(w, err) {
		return
	}
	fuso, err := time.LoadLocation(academia.Fuso)
	if err != nil {
		responderErro(w, err)
		return
	}
	if !validarAluno(&dados, time.Now(), fuso) {
		web.Error(w, http.StatusBadRequest, "aluno_invalido", "Dados do aluno inválidos.")
		return
	}
	aluno, err := h.repositorio.criarAluno(r.Context(), academiaID, usuario, dados, foto)
	if responderErro(w, err) {
		return
	}
	web.JSON(w, http.StatusCreated, aluno)
}

func (h handlers) listarAlunos(w http.ResponseWriter, r *http.Request) {
	academiaID, _, ok := acesso.Require(w, r, h.db, "admin", "recepcao", "treinador")
	if !ok {
		return
	}
	busca, page, pageSize, ok := parametrosAlunos(w, r)
	if !ok {
		return
	}
	status, ok := parametroStatus(w, r)
	if !ok {
		return
	}
	treinadorID, ok := web.OptionalID(w, r, "treinadorId")
	if !ok {
		return
	}
	ordem, ok := ordenarAlunos(w, r)
	if !ok {
		return
	}
	privado, err := h.temPapel(r, academiaID, acesso.UserID(r), "admin", "recepcao")
	if responderErro(w, err) {
		return
	}
	lista, err := h.repositorio.listarAlunos(r.Context(), academiaID, filtroAlunos{busca, status, treinadorID, ordem, page, pageSize})
	if responderErro(w, err) {
		return
	}
	if !privado {
		for i := range lista.Items {
			lista.Items[i].CPF = ""
			lista.Items[i].Endereco = nil
			lista.Items[i].FotoID = nil
		}
	}
	web.JSON(w, http.StatusOK, lista)
}

func (h handlers) temPapel(r *http.Request, academia, usuario int64, papeis ...string) (bool, error) {
	for _, papel := range papeis {
		var existe bool
		err := h.db.QueryRowContext(r.Context(), `SELECT EXISTS (SELECT 1 FROM papeis_do_vinculo
			WHERE academia_id=$1 AND usuario_id=$2 AND papel=$3)`, academia, usuario, papel).Scan(&existe)
		if err != nil || existe {
			return existe, err
		}
	}
	return false, nil
}

func ordenarAlunos(w http.ResponseWriter, r *http.Request) (ordemAluno, bool) {
	q := r.URL.Query()
	ordem := ordemAluno{campo: "nome"}
	if q.Has("orderBy") {
		ordem.campo = q.Get("orderBy")
	}
	direcao := q.Get("direction")
	_, permitido := colunasAluno[ordem.campo]
	if !permitido || len(q["orderBy"]) > 1 || len(q["direction"]) > 1 ||
		(q.Has("direction") && direcao != "asc" && direcao != "desc") {
		web.Error(w, http.StatusBadRequest, "filtro_invalido", "Ordenação inválida.")
		return ordemAluno{}, false
	}
	ordem.decrescente = direcao == "desc"
	return ordem, true
}

func parametroStatus(w http.ResponseWriter, r *http.Request) (string, bool) {
	valores, existe := r.URL.Query()["status"]
	if !existe {
		return "", true
	}
	if len(valores) != 1 || !StatusAlunoValido(valores[0]) {
		web.Error(w, 400, "filtro_invalido", "Status inválido.")
		return "", false
	}
	return valores[0], true
}

func idAluno(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("alunoId"), 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, 400, "id_invalido", "Aluno inválido.")
		return 0, false
	}
	return id, true
}

func (h handlers) buscarAluno(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idAluno(w, r)
	if !ok {
		return
	}
	privado, err := h.temPapel(r, academia, usuario, "admin", "recepcao")
	if responderErro(w, err) {
		return
	}
	equipe := privado
	if !equipe {
		equipe, err = h.temPapel(r, academia, usuario, "treinador")
		if responderErro(w, err) {
			return
		}
	}
	aluno, err := h.repositorio.buscarAluno(r.Context(), academia, id)
	if responderErro(w, err) {
		return
	}
	proprio := aluno.usuarioID.Valid && aluno.usuarioID.Int64 == usuario
	if !equipe && !proprio {
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
		return
	}
	if !privado {
		aluno.FotoID = nil
	}
	if !privado && !proprio {
		aluno.CPF = ""
		aluno.Endereco = nil
	}
	web.JSON(w, 200, aluno)
}

func (h handlers) atualizarAluno(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	id, ok := idAluno(w, r)
	if !ok {
		return
	}
	var entrada entradaAluno
	if !web.Decode(w, r, &entrada) {
		return
	}
	foto, ok := entrada.foto()
	if !ok {
		web.Error(w, 400, "aluno_invalido", "Foto inválida.")
		return
	}
	dados := entrada.dadosAluno
	a, err := h.repositorio.buscarAcademia(r.Context(), academia)
	if responderErro(w, err) {
		return
	}
	fuso, err := time.LoadLocation(a.Fuso)
	if responderErro(w, err) {
		return
	}
	if !validarAluno(&dados, time.Now(), fuso) {
		web.Error(w, 400, "aluno_invalido", "Dados do aluno inválidos.")
		return
	}
	if !responderErro(w, h.repositorio.atualizarAluno(r.Context(), academia, id, usuario, dados, foto)) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h handlers) inativarAluno(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	id, ok := idAluno(w, r)
	if !ok {
		return
	}
	if !responderErro(w, h.repositorio.inativarAluno(r.Context(), academia, id)) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func parametrosAlunos(w http.ResponseWriter, r *http.Request) (string, int, int, bool) {
	page, pageSize, ok := web.Pagination(w, r)
	if !ok {
		return "", 0, 0, false
	}
	busca := r.URL.Query().Get("q")
	if !utf8.ValidString(busca) || utf8.RuneCountInString(busca) > 160 || strings.ContainsRune(busca, '\x00') {
		web.Error(w, http.StatusBadRequest, "filtro_invalido", "Filtro inválido.")
		return "", 0, 0, false
	}
	return busca, page, pageSize, true
}

func (h handlers) emitirConvite(w http.ResponseWriter, r *http.Request) {
	academiaID, _, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	alunoID, err := strconv.ParseInt(r.PathValue("alunoId"), 10, 64)
	if err != nil || alunoID <= 0 {
		web.Error(w, http.StatusBadRequest, "id_invalido", "Aluno inválido.")
		return
	}
	token, err := h.repositorio.emitirConvite(r.Context(), academiaID, alunoID)
	if errors.Is(err, errConflito) {
		web.Error(w, http.StatusConflict, "conflito", "Confira se o aluno já tem conta vinculada, está inativo ou foi bloqueado.")
		return
	}
	if responderErro(w, err) {
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	web.JSON(w, http.StatusCreated, struct {
		Token string `json:"token"`
	}{token})
}

func (h handlers) aceitarConvite(w http.ResponseWriter, r *http.Request) {
	usuario, ok := usuarioAutenticado(w, r)
	if !ok {
		return
	}
	var dados struct {
		Token string `json:"token"`
	}
	if !web.Decode(w, r, &dados) {
		return
	}
	if !tokenValido(dados.Token) {
		web.Error(w, http.StatusBadRequest, "convite_invalido", "Convite inválido.")
		return
	}
	err := h.repositorio.aceitarConvite(r.Context(), dados.Token, usuario)
	switch {
	case errors.Is(err, errNaoEncontrado):
		web.Error(w, http.StatusNotFound, "nao_encontrado", "Código não encontrado. Confira se copiou o convite completo.")
	case errors.Is(err, errConflito):
		web.Error(w, http.StatusConflict, "conflito", "Convite indisponível. Use o código mais recente ou fale com a equipe.")
	case err != nil:
		responderErro(w, err)
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}

func responderErro(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	var estado interface{ SQLState() string }
	switch {
	case errors.Is(err, errSemLiberacao):
		web.Error(w, http.StatusForbidden, "liberacao_necessaria", "A criação deste espaço precisa de liberação do TreinOPP.")
	case errors.Is(err, errNaoEncontrado):
		web.Error(w, http.StatusNotFound, "nao_encontrado", "Recurso não encontrado.")
	case errors.Is(err, errConflito), errors.As(err, &estado) && estado.SQLState() == "23505":
		web.Error(w, http.StatusConflict, "conflito", "Operação em conflito com o cadastro.")
	default:
		web.Error(w, http.StatusInternalServerError, "erro_interno", "Erro interno.")
	}
	return true
}
