package loja

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

type produtoEntrada struct {
	Nome          string `json:"nome"`
	PrecoCentavos int64  `json:"precoCentavos"`
}
type produto struct {
	ID            int64  `json:"id"`
	Nome          string `json:"nome"`
	PrecoCentavos int64  `json:"precoCentavos"`
	Saldo         int64  `json:"saldo"`
}

func salvarProduto(r *http.Request, db *sql.DB, a, id int64, e produtoEntrada) (any, int, error) {
	e.Nome = strings.TrimSpace(e.Nome)
	if !texto(e.Nome, 160) || e.PrecoCentavos < 1 || e.PrecoCentavos > 1000000000 {
		return nil, 0, errInvalido
	}
	var result int64
	var err error
	status := 201
	if id == 0 {
		err = db.QueryRowContext(r.Context(), `INSERT INTO produtos_loja(academia_id,nome,preco_centavos) VALUES($1,$2,$3) RETURNING id`, a, e.Nome, e.PrecoCentavos).Scan(&result)
	} else {
		status = 200
		err = db.QueryRowContext(r.Context(), `UPDATE produtos_loja SET nome=$3,preco_centavos=$4 WHERE academia_id=$1 AND id=$2 RETURNING id`, a, id, e.Nome, e.PrecoCentavos).Scan(&result)
	}
	return idResposta{result}, status, err
}
func listarProdutos(w http.ResponseWriter, r *http.Request, db *sql.DB, a int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if len(r.URL.Query()["q"]) > 1 || !buscaValida(q) {
		return nil, 0, errInvalido
	}
	var total int64
	if err := db.QueryRowContext(r.Context(), `SELECT count(*) FROM produtos_loja WHERE academia_id=$1 AND strpos(lower(nome),lower($2))>0`, a, q).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT id,nome,preco_centavos,saldo FROM produtos_loja WHERE academia_id=$1 AND strpos(lower(nome),lower($2))>0 ORDER BY nome,id LIMIT $3 OFFSET $4`, a, q, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	itens := []produto{}
	for rows.Next() {
		var p produto
		if err := rows.Scan(&p.ID, &p.Nome, &p.PrecoCentavos, &p.Saldo); err != nil {
			return nil, 0, err
		}
		itens = append(itens, p)
	}
	return lista[produto]{itens, total}, 200, rows.Err()
}

func buscaValida(q string) bool {
	return utf8.ValidString(q) && utf8.RuneCountInString(q) <= 160 && !strings.ContainsRune(q, 0)
}

type ajusteEntrada struct {
	Variacao int64  `json:"variacao"`
	Motivo   string `json:"motivo"`
}

func ajustar(r *http.Request, db *sql.DB, a, u, p int64, e ajusteEntrada) (any, int, error) {
	k, err := chave(r)
	if err != nil {
		return nil, 0, err
	}
	e.Motivo = strings.TrimSpace(e.Motivo)
	if e.Variacao == 0 || e.Variacao < -1000000000 || e.Variacao > 1000000000 || !texto(e.Motivo, 500) {
		return nil, 0, errInvalido
	}
	hash := resumo(struct {
		Produto int64
		Entrada ajusteEntrada
	}{p, e})
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	if err = bloquearChave(r, tx, a, u, "ajuste:"+k); err != nil {
		return nil, 0, err
	}
	var id int64
	var anterior string
	err = tx.QueryRowContext(r.Context(), `SELECT id,resumo FROM movimentacoes_loja WHERE academia_id=$1 AND usuario_id=$2 AND chave=$3`, a, u, k).Scan(&id, &anterior)
	if err == nil {
		if anterior != hash {
			return nil, 0, errConflito
		}
		return idResposta{id}, 200, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, 0, err
	}
	var saldo int64
	if err = tx.QueryRowContext(r.Context(), `SELECT saldo FROM produtos_loja WHERE academia_id=$1 AND id=$2 FOR UPDATE`, a, p).Scan(&saldo); err != nil {
		return nil, 0, err
	}
	if saldo+e.Variacao < 0 || saldo+e.Variacao > 1000000000 {
		return nil, 0, errConflito
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE produtos_loja SET saldo=$3 WHERE academia_id=$1 AND id=$2`, a, p, saldo+e.Variacao); err != nil {
		return nil, 0, err
	}
	err = tx.QueryRowContext(r.Context(), `INSERT INTO movimentacoes_loja(academia_id,produto_id,usuario_id,variacao,motivo,tipo,chave,resumo) VALUES($1,$2,$3,$4,$5,'ajuste',$6,$7) RETURNING id`, a, p, u, e.Variacao, e.Motivo, k, hash).Scan(&id)
	if err != nil {
		return nil, 0, err
	}
	if err = tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, 201, nil
}

type movimento struct {
	ID       int64     `json:"id"`
	Variacao int64     `json:"variacao"`
	Motivo   string    `json:"motivo"`
	Tipo     string    `json:"tipo"`
	VendaID  *int64    `json:"vendaId"`
	CriadaEm time.Time `json:"criadaEm"`
}

func listarMovimentos(w http.ResponseWriter, r *http.Request, db *sql.DB, a, p int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var total int64
	err := db.QueryRowContext(r.Context(), `SELECT (SELECT count(*) FROM movimentacoes_loja m WHERE m.academia_id=p.academia_id AND m.produto_id=p.id) FROM produtos_loja p WHERE p.academia_id=$1 AND p.id=$2`, a, p).Scan(&total)
	if err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT id,variacao,motivo,tipo,venda_id,criada_em FROM movimentacoes_loja WHERE academia_id=$1 AND produto_id=$2 ORDER BY id DESC LIMIT $3 OFFSET $4`, a, p, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	itens := []movimento{}
	for rows.Next() {
		var m movimento
		if err := rows.Scan(&m.ID, &m.Variacao, &m.Motivo, &m.Tipo, &m.VendaID, &m.CriadaEm); err != nil {
			return nil, 0, err
		}
		itens = append(itens, m)
	}
	return lista[movimento]{itens, total}, 200, rows.Err()
}
