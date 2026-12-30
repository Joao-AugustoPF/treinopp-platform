package caixa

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

type despesaEntrada struct {
	Data      string `json:"data"`
	Categoria string `json:"categoria"`
	Descricao string `json:"descricao"`
	Valor     int64  `json:"valorCentavos"`
}

type despesa struct {
	ID int64 `json:"id"`
	despesaEntrada
	Autor        int64      `json:"autorId"`
	Criada       time.Time  `json:"criadaEm"`
	Cancelada    *time.Time `json:"canceladaEm"`
	CanceladaPor *int64     `json:"canceladaPor"`
}

func dataValida(s, formato string) bool {
	t, err := time.Parse(formato, s)
	return err == nil && t.Year() > 0 && t.Format(formato) == s
}

func textoValido(s string, limite int) bool {
	return strings.TrimSpace(s) != "" && !strings.ContainsRune(s, 0) && utf8.RuneCountInString(s) <= limite
}

func entradaValida(e despesaEntrada, chave string) bool {
	return dataValida(e.Data, "2006-01-02") && textoValido(e.Categoria, 100) &&
		textoValido(e.Descricao, 500) && e.Valor > 0 && e.Valor <= 9007199254740991 && textoValido(chave, 128)
}

func falha(w http.ResponseWriter, err error) {
	if errors.Is(err, sql.ErrNoRows) {
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
		return
	}
	web.Error(w, 500, "erro_interno", "Erro interno.")
}

func Register(mux *http.ServeMux, db *sql.DB) {
	registrar := func(pattern string, fn func(http.ResponseWriter, *http.Request, int64, int64)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			a, u, ok := acesso.Require(w, r, db, "admin")
			if ok {
				fn(w, r, a, u)
			}
		})
	}
	registrar("GET /v1/academias/{id}/caixa", func(w http.ResponseWriter, r *http.Request, a, _ int64) { consultarCaixa(w, r, db, a) })
	registrar("GET /v1/academias/{id}/despesas", func(w http.ResponseWriter, r *http.Request, a, _ int64) { listar(w, r, db, a) })
	registrar("POST /v1/academias/{id}/despesas", func(w http.ResponseWriter, r *http.Request, a, u int64) { criar(w, r, db, a, u) })
	registrar("DELETE /v1/academias/{id}/despesas/{despesaId}", func(w http.ResponseWriter, r *http.Request, a, u int64) { cancelar(w, r, db, a, u) })
}

func mesValido(w http.ResponseWriter, r *http.Request) (string, bool) {
	valores := r.URL.Query()["mes"]
	if len(valores) != 1 || !dataValida(valores[0], "2006-01") {
		web.Error(w, 400, "mes_invalido", "Mês inválido.")
		return "", false
	}
	return valores[0] + "-01", true
}

type resumo struct {
	Recebimentos int64 `json:"recebimentosCentavos"`
	Estornos     int64 `json:"estornosCentavos"`
	Despesas     int64 `json:"despesasCentavos"`
	Saldo        int64 `json:"saldoLiquidoCentavos"`
	AReceber     int64 `json:"aReceberCentavos"`
	Vencidos     int64 `json:"vencidosCentavos"`
}

func consultarCaixa(w http.ResponseWriter, r *http.Request, db *sql.DB, a int64) {
	mes, ok := mesValido(w, r)
	if !ok {
		return
	}
	var s resumo
	err := db.QueryRowContext(r.Context(), `WITH limites AS (
 SELECT ($2::date::timestamp AT TIME ZONE fuso) inicio,
 (($2::date + interval '1 month')::timestamp AT TIME ZONE fuso) fim,
 (now() AT TIME ZONE fuso)::date hoje FROM academias WHERE id=$1
 ), movimentos AS (
 SELECT coalesce(sum(m.valor_centavos) FILTER (WHERE p.pago_em>=l.inicio AND p.pago_em<l.fim),0) recebimentos,
 coalesce(sum(m.valor_centavos) FILTER (WHERE p.estornado_em>=l.inicio AND p.estornado_em<l.fim),0) estornos
 FROM pagamentos p JOIN mensalidades m ON m.academia_id=p.academia_id AND m.id=p.mensalidade_id
 CROSS JOIN limites l WHERE p.academia_id=$1
 ), gastos AS (
 SELECT coalesce(sum(valor_centavos),0) total FROM despesas WHERE academia_id=$1 AND cancelada_em IS NULL
 AND data >= $2::date AND data < $2::date + interval '1 month'
 ), abertas AS (
 SELECT coalesce(sum(m.valor_centavos),0) receber,
 coalesce(sum(m.valor_centavos) FILTER (WHERE m.vencimento<l.hoje),0) vencidos
 FROM mensalidades m CROSS JOIN limites l WHERE m.academia_id=$1
 AND m.vencimento >= $2::date AND m.vencimento < $2::date + interval '1 month'
 AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE p.academia_id=m.academia_id AND p.mensalidade_id=m.id AND p.estornado_em IS NULL)
 ) SELECT recebimentos,estornos,total,recebimentos-estornos-total,receber,vencidos
 FROM movimentos CROSS JOIN gastos CROSS JOIN abertas`, a, mes).Scan(&s.Recebimentos, &s.Estornos, &s.Despesas, &s.Saldo, &s.AReceber, &s.Vencidos)
	if err != nil {
		falha(w, err)
		return
	}
	web.JSON(w, 200, s)
}

func listar(w http.ResponseWriter, r *http.Request, db *sql.DB, a int64) {
	mes, ok := mesValido(w, r)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	var total int64
	if err := db.QueryRowContext(r.Context(), `SELECT count(*) FROM despesas WHERE academia_id=$1 AND data >= $2::date AND data < $2::date + interval '1 month'`, a, mes).Scan(&total); err != nil {
		falha(w, err)
		return
	}
	rows, err := db.QueryContext(r.Context(), `SELECT id,data::text,categoria,descricao,valor_centavos,autor_id,criada_em,cancelada_em,cancelada_por
 FROM despesas WHERE academia_id=$1 AND data >= $2::date AND data < $2::date + interval '1 month'
 ORDER BY data DESC,id DESC LIMIT $3 OFFSET $4`, a, mes, size, page*size)
	if err != nil {
		falha(w, err)
		return
	}
	defer rows.Close()
	items := []despesa{}
	for rows.Next() {
		var d despesa
		if err := rows.Scan(&d.ID, &d.Data, &d.Categoria, &d.Descricao, &d.Valor, &d.Autor, &d.Criada, &d.Cancelada, &d.CanceladaPor); err != nil {
			falha(w, err)
			return
		}
		items = append(items, d)
	}
	if err := rows.Err(); err != nil {
		falha(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items, "total": total})
}

func criar(w http.ResponseWriter, r *http.Request, db *sql.DB, a, u int64) {
	var e despesaEntrada
	if !web.Decode(w, r, &e) {
		return
	}
	chave := r.Header.Get("Idempotency-Key")
	if !entradaValida(e, chave) || len(r.Header.Values("Idempotency-Key")) != 1 {
		web.Error(w, 400, "dados_invalidos", "Dados ou chave inválidos.")
		return
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		falha(w, err)
		return
	}
	defer tx.Rollback()
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO despesas(academia_id,autor_id,chave,data,categoria,descricao,valor_centavos)
 VALUES($1,$2,$3,$4::date,$5,$6,$7) ON CONFLICT(academia_id,chave) DO NOTHING RETURNING id`, a, u, chave, e.Data, e.Categoria, e.Descricao, e.Valor).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		var igual bool
		err = tx.QueryRowContext(r.Context(), `SELECT id,data=$3::date AND categoria=$4 AND descricao=$5 AND valor_centavos=$6
 FROM despesas WHERE academia_id=$1 AND chave=$2`, a, chave, e.Data, e.Categoria, e.Descricao, e.Valor).Scan(&id, &igual)
		if err == nil && !igual {
			web.Error(w, 409, "chave_em_conflito", "Chave usada com dados diferentes.")
			return
		}
	}
	if err != nil {
		falha(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		falha(w, err)
		return
	}
	web.JSON(w, 201, map[string]int64{"id": id})
}

func cancelar(w http.ResponseWriter, r *http.Request, db *sql.DB, a, u int64) {
	raw := r.PathValue("despesaId")
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 || strconv.FormatInt(id, 10) != raw {
		web.Error(w, 400, "dados_invalidos", "Identificador inválido.")
		return
	}
	var found int64
	err = db.QueryRowContext(r.Context(), `UPDATE despesas SET cancelada_em=coalesce(cancelada_em,clock_timestamp()),
 cancelada_por=coalesce(cancelada_por,$3) WHERE academia_id=$1 AND id=$2 RETURNING id`, a, id, u).Scan(&found)
	if err != nil {
		falha(w, err)
		return
	}
	w.WriteHeader(204)
}
