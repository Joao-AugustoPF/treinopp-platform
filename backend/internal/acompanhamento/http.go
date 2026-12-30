package acompanhamento

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type api struct{ db *sql.DB }

func Register(mux *http.ServeMux, db *sql.DB) {
	a := &api{db}
	mux.HandleFunc("GET /v1/academias/{id}/acompanhamento/inativos", a.listar)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/acompanhamento", a.obter)
	mux.HandleFunc("POST /v1/academias/{id}/alunos/{alunoId}/acompanhamento", a.registrar)
}

// Os parâmetros são academia e usuário. O alias a identifica o aluno.
const permitido = `EXISTS (SELECT 1 FROM papeis_do_vinculo p
 WHERE p.academia_id=$1 AND p.usuario_id=$2 AND
 (p.papel IN ('admin','recepcao') OR (p.papel='treinador' AND EXISTS
 (SELECT 1 FROM treinadores t WHERE t.academia_id=$1 AND t.id=a.treinador_id
 AND t.usuario_id=$2 AND t.status='ativo'))))`

type contato struct {
	ID      int64     `json:"id"`
	AutorID int64     `json:"autorId"`
	Texto   string    `json:"texto"`
	Retorno *string   `json:"retornoEm"`
	Criado  time.Time `json:"criadoEm"`
}
type aluno struct {
	ID            int64      `json:"id"`
	Nome          string     `json:"nome"`
	Status        string     `json:"status"`
	TreinadorID   *int64     `json:"treinadorId"`
	TreinadorNome *string    `json:"treinadorNome"`
	Ultima        *time.Time `json:"ultimaAtividade"`
	Dias          int        `json:"diasSemAtividade"`
	UltimoTexto   *string    `json:"ultimaAnotacao"`
	Retorno       *string    `json:"proximoRetorno"`
}

const dadosAluno = `SELECT a.id,a.nome,a.status,a.treinador_id,t.nome,v.ultima_atividade,
 v.dias_sem_atividade,c.texto,n.retorno_em::text
 FROM alunos a JOIN atividade_alunos v ON (v.academia_id,v.aluno_id)=(a.academia_id,a.id)
 LEFT JOIN treinadores t ON (t.academia_id,t.id)=(a.academia_id,a.treinador_id)
 LEFT JOIN LATERAL (SELECT texto,retorno_em FROM acompanhamentos
 WHERE academia_id=a.academia_id AND aluno_id=a.id ORDER BY criado_em DESC,id DESC LIMIT 1) c ON true
 LEFT JOIN LATERAL (SELECT retorno_em FROM acompanhamentos
 WHERE academia_id=a.academia_id AND aluno_id=a.id AND retorno_em IS NOT NULL
 ORDER BY criado_em DESC,id DESC LIMIT 1) n ON true
 WHERE a.academia_id=$1 AND ` + permitido

const filtroInativos = ` AND (a.status='inativo' OR (a.status='ativo' AND v.dias_sem_atividade >= $3))`

type scanner interface{ Scan(...any) error }

func lerAluno(s scanner) (aluno, error) {
	var a aluno
	err := s.Scan(&a.ID, &a.Nome, &a.Status, &a.TreinadorID, &a.TreinadorNome, &a.Ultima, &a.Dias, &a.UltimoTexto, &a.Retorno)
	return a, err
}

func falha(w http.ResponseWriter) { web.Error(w, 500, "erro_interno", "Erro interno.") }

func (a *api) listar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, a.db, "admin", "recepcao", "treinador")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	dias := 14
	if v, exists := r.URL.Query()["dias"]; exists {
		n, err := strconv.Atoi(v[0])
		if len(v) != 1 || err != nil || n < 1 || n > 365 {
			web.Error(w, 400, "dias_invalidos", "Dias deve estar entre 1 e 365.")
			return
		}
		dias = n
	}
	var total int64
	err := a.db.QueryRowContext(r.Context(), `SELECT count(*) FROM alunos a
 JOIN atividade_alunos v ON (v.academia_id,v.aluno_id)=(a.academia_id,a.id)
 WHERE a.academia_id=$1 AND `+permitido+filtroInativos, academia, usuario, dias).Scan(&total)
	if err != nil {
		falha(w)
		return
	}
	rows, err := a.db.QueryContext(r.Context(), dadosAluno+filtroInativos+`
 ORDER BY v.dias_sem_atividade DESC,a.id ASC LIMIT $4 OFFSET $5`, academia, usuario, dias, size, page*size)
	if err != nil {
		falha(w)
		return
	}
	defer rows.Close()
	items := make([]aluno, 0)
	for rows.Next() {
		item, err := lerAluno(rows)
		if err != nil {
			falha(w)
			return
		}
		items = append(items, item)
	}
	if rows.Err() != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items, "total": total, "page": page, "pageSize": size})
}

func (a *api) autorizar(w http.ResponseWriter, r *http.Request) (int64, int64, int64, bool) {
	academia, usuario, ok := acesso.Require(w, r, a.db, "admin", "recepcao", "treinador")
	if !ok {
		return 0, 0, 0, false
	}
	id, err := strconv.ParseInt(r.PathValue("alunoId"), 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, 400, "id_invalido", "Aluno inválido.")
		return 0, 0, 0, false
	}
	var autorizado bool
	err = a.db.QueryRowContext(r.Context(), `SELECT `+permitido+` FROM alunos a WHERE a.academia_id=$1 AND a.id=$3`, academia, usuario, id).Scan(&autorizado)
	if errors.Is(err, sql.ErrNoRows) {
		web.Error(w, 404, "nao_encontrado", "Aluno não encontrado.")
		return 0, 0, 0, false
	}
	if err != nil {
		falha(w)
		return 0, 0, 0, false
	}
	if !autorizado {
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
		return 0, 0, 0, false
	}
	return academia, usuario, id, true
}

func (a *api) obter(w http.ResponseWriter, r *http.Request) {
	academia, usuario, id, ok := a.autorizar(w, r)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	item, err := lerAluno(a.db.QueryRowContext(r.Context(), dadosAluno+" AND a.id=$3", academia, usuario, id))
	if errors.Is(err, sql.ErrNoRows) {
		web.Error(w, 404, "nao_encontrado", "Aluno não encontrado.")
		return
	}
	if err != nil {
		falha(w)
		return
	}
	var total int64
	err = a.db.QueryRowContext(r.Context(), `SELECT count(*) FROM acompanhamentos WHERE academia_id=$1 AND aluno_id=$2`, academia, id).Scan(&total)
	if err != nil {
		falha(w)
		return
	}
	rows, err := a.db.QueryContext(r.Context(), `SELECT id,autor_id,texto,retorno_em::text,criado_em FROM acompanhamentos
 WHERE academia_id=$1 AND aluno_id=$2 ORDER BY criado_em DESC,id DESC LIMIT $3 OFFSET $4`, academia, id, size, page*size)
	if err != nil {
		falha(w)
		return
	}
	defer rows.Close()
	items := make([]contato, 0)
	for rows.Next() {
		var c contato
		if rows.Scan(&c.ID, &c.AutorID, &c.Texto, &c.Retorno, &c.Criado) != nil {
			falha(w)
			return
		}
		items = append(items, c)
	}
	if rows.Err() != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, map[string]any{"aluno": item, "items": items, "total": total, "page": page, "pageSize": size})
}

type entrada struct {
	Texto   string  `json:"texto"`
	Retorno *string `json:"retornoEm"`
	Chave   string  `json:"chave"`
}

func valida(e entrada) bool {
	if strings.TrimSpace(e.Texto) == "" || utf8.RuneCountInString(e.Texto) > 2000 || strings.ContainsRune(e.Texto, 0) || strings.ContainsRune(e.Chave, 0) || len(e.Chave) < 1 || utf8.RuneCountInString(e.Chave) > 128 || strings.TrimSpace(e.Chave) != e.Chave {
		return false
	}
	if e.Retorno != nil {
		d, err := time.Parse("2006-01-02", *e.Retorno)
		if err != nil || d.Format("2006-01-02") != *e.Retorno || d.Year() < 1 {
			return false
		}
	}
	return true
}

func (a *api) registrar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, id, ok := a.autorizar(w, r)
	if !ok {
		return
	}
	var e entrada
	if !web.Decode(w, r, &e) {
		return
	}
	if !valida(e) {
		web.Error(w, 400, "dados_invalidos", "Dados inválidos.")
		return
	}
	var novo int64
	err := a.db.QueryRowContext(r.Context(), `INSERT INTO acompanhamentos(academia_id,aluno_id,autor_id,texto,retorno_em,chave)
 VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (academia_id,autor_id,chave) DO NOTHING RETURNING id`,
		academia, id, usuario, e.Texto, e.Retorno, e.Chave).Scan(&novo)
	if errors.Is(err, sql.ErrNoRows) {
		var igual bool
		err = a.db.QueryRowContext(r.Context(), `SELECT id,aluno_id=$4 AND texto=$5 AND retorno_em IS NOT DISTINCT FROM $6::date
 FROM acompanhamentos WHERE academia_id=$1 AND autor_id=$2 AND chave=$3`, academia, usuario, e.Chave, id, e.Texto, e.Retorno).Scan(&novo, &igual)
		if err != nil {
			falha(w)
			return
		}
		if !igual {
			web.Error(w, 409, "chave_reutilizada", "Chave usada com outros dados.")
			return
		}
	} else if err != nil {
		falha(w)
		return
	}
	web.JSON(w, 201, map[string]int64{"id": novo})
}
