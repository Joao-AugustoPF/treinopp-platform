// Package historico reúne avaliações e triagens consentidas por aluno.
package historico

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/triagem"
	"treinopp/backend/internal/web"
)

type handlers struct{ db *sql.DB }

// Register registra as consultas de histórico da academia.
func Register(mux *http.ServeMux, db *sql.DB) {
	h := handlers{db}
	mux.HandleFunc("GET /v1/academias/{id}/historico/alunos", h.alunos)
	mux.HandleFunc("GET /v1/academias/{id}/alunos/{alunoId}/historico", h.registros)
}

type metrica struct {
	Tipo    string  `json:"tipo"`
	Valor   float64 `json:"valor"`
	Unidade string  `json:"unidade"`
}

type registro struct {
	ID        int64            `json:"id"`
	Tipo      string           `json:"tipo"`
	Data      time.Time        `json:"data"`
	Metricas  []metrica        `json:"metricas"`
	Respostas []triagem.Resumo `json:"respostas"`
	Pontos    []triagem.Ponto  `json:"pontos"`
}

func decodificarRegistro(item *registro, idade int, dados []byte) error {
	if item.Tipo == "avaliacao" {
		return json.Unmarshal(dados, &item.Metricas)
	}
	f := triagem.Ficha{Idade: idade}
	if err := json.Unmarshal(dados, &f.Respostas); err != nil {
		return err
	}
	item.Respostas = append(item.Respostas, f.Resumo()...)
	item.Pontos = append(item.Pontos, f.Pontos()...)
	return nil
}

// O mesmo predicado limita tanto a busca quanto a consulta direta.
const autorizado = `EXISTS (
 SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p
 ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id
 WHERE v.academia_id=a.academia_id AND v.usuario_id=$2 AND v.ativo AND (
   p.papel='admin' OR
   (p.papel='aluno' AND a.usuario_id=v.usuario_id) OR
   (p.papel='treinador' AND EXISTS (
     SELECT 1 FROM treinadores t WHERE t.academia_id=a.academia_id
     AND t.id=a.treinador_id AND t.usuario_id=v.usuario_id AND t.status='ativo'
   ))
 )
)`

func falha(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, sql.ErrNoRows) {
		web.Error(w, 404, "nao_encontrado", "Aluno não encontrado.")
	} else {
		web.Error(w, 500, "erro_interno", "Erro interno.")
	}
	return true
}

func (h handlers) alunos(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "treinador", "aluno")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	if len(r.URL.Query()["q"]) > 1 || len([]rune(r.URL.Query().Get("q"))) > 160 || strings.ContainsRune(r.URL.Query().Get("q"), 0) {
		web.Error(w, 400, "filtro_invalido", "Busca inválida.")
		return
	}
	q := r.URL.Query().Get("q")
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	const filtro = ` FROM alunos a WHERE a.academia_id=$1 AND ` + autorizado +
		` AND strpos(lower(a.nome),lower($3::text))>0`
	var total int64
	if falha(w, tx.QueryRowContext(r.Context(), "SELECT count(*)"+filtro, academia, usuario, q).Scan(&total)) {
		return
	}
	const colunas = `SELECT a.id,a.nome,
 CASE WHEN EXISTS (SELECT 1 FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel='admin')
 THEN a.foto_id END`
	rows, err := tx.QueryContext(r.Context(), colunas+filtro+
		" ORDER BY a.nome,a.id LIMIT $4 OFFSET $5", academia, usuario, q, size, int64(page)*int64(size))
	if falha(w, err) {
		return
	}
	type aluno struct {
		ID     int64  `json:"id"`
		Nome   string `json:"nome"`
		FotoID *int64 `json:"fotoId,omitempty"`
	}
	itens := []aluno{}
	for rows.Next() {
		var a aluno
		if err = rows.Scan(&a.ID, &a.Nome, &a.FotoID); err != nil {
			rows.Close()
			falha(w, err)
			return
		}
		itens = append(itens, a)
	}
	err = rows.Err()
	rows.Close()
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	web.JSON(w, 200, struct {
		Items []aluno `json:"items"`
		Total int64   `json:"total"`
	}{itens, total})
}

func (h handlers) registros(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "treinador", "aluno")
	if !ok {
		return
	}
	aluno, err := strconv.ParseInt(r.PathValue("alunoId"), 10, 64)
	if err != nil || aluno <= 0 {
		web.Error(w, 400, "id_invalido", "Aluno inválido.")
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	tipo := r.URL.Query().Get("tipo")
	if len(r.URL.Query()["tipo"]) > 1 || (tipo != "" && tipo != "avaliacao" && tipo != "triagem") {
		web.Error(w, 400, "filtro_invalido", "Tipo de histórico inválido.")
		return
	}
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	var permitido bool
	err = tx.QueryRowContext(r.Context(), `SELECT `+autorizado+`
 FROM alunos a WHERE a.academia_id=$1 AND a.id=$3`, academia, usuario, aluno).Scan(&permitido)
	if falha(w, err) {
		return
	}
	if !permitido {
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
		return
	}
	const registros = ` FROM (
 SELECT id,data,'avaliacao'::text AS tipo,0 AS idade,
   coalesce((SELECT jsonb_agg(jsonb_build_object('tipo',m.tipo,'valor',m.valor,'unidade',m.unidade) ORDER BY m.tipo)
     FROM metricas_fisicas m WHERE m.academia_id=a.academia_id AND m.aluno_id=a.aluno_id AND m.avaliacao_id=a.id),'[]'::jsonb) AS dados
 FROM avaliacoes_fisicas a WHERE a.academia_id=$1 AND a.aluno_id=$3
 UNION ALL
 SELECT id,concluida_em,'triagem'::text,idade,respostas FROM historico_triagens
 WHERE academia_id=$1 AND aluno_id=$3
 ) h WHERE ($2::text='' OR tipo=$2)`
	var total int64
	if falha(w, tx.QueryRowContext(r.Context(), "SELECT count(*)"+registros, academia, tipo, aluno).Scan(&total)) {
		return
	}
	rows, err := tx.QueryContext(r.Context(), "SELECT id,data,tipo,idade,dados"+registros+
		" ORDER BY data DESC,tipo,id DESC LIMIT $4 OFFSET $5", academia, tipo, aluno, size, int64(page)*int64(size))
	if falha(w, err) {
		return
	}
	itens := []registro{}
	for rows.Next() {
		item := registro{Metricas: []metrica{}, Respostas: []triagem.Resumo{}, Pontos: []triagem.Ponto{}}
		var idade int
		var dados []byte
		err = rows.Scan(&item.ID, &item.Data, &item.Tipo, &idade, &dados)
		if err == nil {
			err = decodificarRegistro(&item, idade, dados)
		}
		if err != nil {
			rows.Close()
			falha(w, err)
			return
		}
		item.Data = item.Data.UTC()
		itens = append(itens, item)
	}
	err = rows.Err()
	rows.Close()
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	web.JSON(w, 200, struct {
		Items []registro `json:"items"`
		Total int64      `json:"total"`
	}{itens, total})
}
