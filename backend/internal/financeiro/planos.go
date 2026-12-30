package financeiro

import (
	"database/sql"
	"net/http"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

type dadosPlano struct {
	Nome      string `json:"nome"`
	Valor     int64  `json:"valorCentavos"`
	Duracao   int    `json:"duracaoMeses"`
	Condicoes string `json:"condicoes"`
	Ativo     *bool  `json:"ativo"`
}

type plano struct {
	ID int64 `json:"id"`
	dadosPlano
}

func salvarPlano(r *http.Request, db *sql.DB, academia, id int64, dados dadosPlano) (any, int, error) {
	dados.Nome = strings.TrimSpace(dados.Nome)
	dados.Condicoes = strings.TrimSpace(dados.Condicoes)
	if !textoValido(dados.Nome, 160) || dados.Valor <= 0 || dados.Duracao < 1 || dados.Duracao > 1200 ||
		!utf8.ValidString(dados.Condicoes) || utf8.RuneCountInString(dados.Condicoes) > 2000 ||
		strings.ContainsRune(dados.Condicoes, '\x00') || (id != 0 && dados.Ativo == nil) {
		return nil, 0, errInvalido
	}
	ativo := true
	if dados.Ativo != nil {
		ativo = *dados.Ativo
	}
	if id == 0 {
		err := db.QueryRowContext(r.Context(), `INSERT INTO planos (academia_id,nome,valor_centavos,duracao_meses,condicoes,ativo)
			VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, academia, dados.Nome, dados.Valor, dados.Duracao, dados.Condicoes, ativo).Scan(&id)
		return idResposta{id}, 201, err
	}
	var encontrado int64
	err := db.QueryRowContext(r.Context(), `UPDATE planos SET nome=$3,valor_centavos=$4,duracao_meses=$5,condicoes=$6,ativo=$7
		WHERE academia_id=$1 AND id=$2 RETURNING id`, academia, id, dados.Nome, dados.Valor, dados.Duracao, dados.Condicoes, ativo).Scan(&encontrado)
	return nil, 204, err
}

func desativarPlano(r *http.Request, db *sql.DB, academia, id int64) (any, int, error) {
	var encontrado int64
	err := db.QueryRowContext(r.Context(), "UPDATE planos SET ativo=false WHERE academia_id=$1 AND id=$2 RETURNING id", academia, id).Scan(&encontrado)
	return nil, 204, err
}

func consultarPlano(r *http.Request, db *sql.DB, academia, id int64) (any, int, error) {
	var p plano
	err := db.QueryRowContext(r.Context(), `SELECT id,nome,valor_centavos,duracao_meses,condicoes,ativo FROM planos
		WHERE academia_id=$1 AND id=$2`, academia, id).Scan(&p.ID, &p.Nome, &p.Valor, &p.Duracao, &p.Condicoes, &p.Ativo)
	return p, 200, err
}

func listarPlanos(w http.ResponseWriter, r *http.Request, db *sql.DB, academia int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if !utf8.ValidString(q) || utf8.RuneCountInString(q) > 160 || strings.ContainsRune(q, '\x00') ||
		len(r.URL.Query()["q"]) > 1 || len(r.URL.Query()["ativo"]) > 1 {
		return nil, 0, errInvalido
	}
	var ativo any
	if values, exists := r.URL.Query()["ativo"]; exists {
		switch values[0] {
		case "true":
			ativo = true
		case "false":
			ativo = false
		default:
			return nil, 0, errInvalido
		}
	}
	const filtro = " FROM planos WHERE academia_id=$1 AND strpos(lower(nome),lower($2))>0 AND ($3::boolean IS NULL OR ativo=$3)"
	var total int64
	if err := db.QueryRowContext(r.Context(), "SELECT count(*)"+filtro, academia, q, ativo).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), "SELECT id,nome,valor_centavos,duracao_meses,condicoes,ativo"+filtro+
		" ORDER BY lower(nome),id LIMIT $4 OFFSET $5", academia, q, ativo, size, page*size)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []plano{}
	for rows.Next() {
		var p plano
		if err := rows.Scan(&p.ID, &p.Nome, &p.Valor, &p.Duracao, &p.Condicoes, &p.Ativo); err != nil {
			return nil, 0, err
		}
		items = append(items, p)
	}
	return lista[plano]{items, total}, 200, rows.Err()
}
