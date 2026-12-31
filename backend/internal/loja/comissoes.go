package loja

import (
	"database/sql"
	"errors"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

type configuracao struct {
	VendedorPontos  int64 `json:"vendedorPontos"`
	TreinadorPontos int64 `json:"treinadorPontos"`
}

func lerConfiguracao(r *http.Request, db *sql.DB, a int64) (any, int, error) {
	var c configuracao
	err := db.QueryRowContext(r.Context(), `SELECT vendedor_pontos,treinador_pontos FROM configuracoes_comissoes_loja WHERE academia_id=$1`, a).Scan(&c.VendedorPontos, &c.TreinadorPontos)
	if errors.Is(err, sql.ErrNoRows) {
		err = nil
	}
	return c, 200, err
}
func salvarConfiguracao(r *http.Request, db *sql.DB, a int64, c configuracao) (any, int, error) {
	if c.VendedorPontos < 0 || c.TreinadorPontos < 0 || c.VendedorPontos > 10000 || c.TreinadorPontos > 10000 || c.VendedorPontos+c.TreinadorPontos > 10000 {
		return nil, 0, errInvalido
	}
	_, err := db.ExecContext(r.Context(), `INSERT INTO configuracoes_comissoes_loja(academia_id,vendedor_pontos,treinador_pontos) VALUES($1,$2,$3)
 ON CONFLICT(academia_id) DO UPDATE SET vendedor_pontos=excluded.vendedor_pontos,treinador_pontos=excluded.treinador_pontos`, a, c.VendedorPontos, c.TreinadorPontos)
	return c, 200, err
}
func calcularComissao(base, pontos int64) int64 {
	return (base/10000)*pontos + ((base%10000)*pontos+5000)/10000
}

type comissaoEntrada struct {
	Tipo        string `json:"tipo"`
	OrigemID    int64  `json:"origemId"`
	VendedorID  *int64 `json:"vendedorId,omitempty"`
	TreinadorID *int64 `json:"treinadorId,omitempty"`
}
type origem struct {
	valor     int64
	estornada bool
	vendedor  *int64
	treinador *int64
}

// O bloqueio da origem serializa atribuições e estornos.
func bloquearOrigem(r *http.Request, tx *sql.Tx, a, id int64, tipo string) (origem, error) {
	var o origem
	var err error
	switch tipo {
	case "venda":
		err = tx.QueryRowContext(r.Context(), `SELECT valor_centavos,estornada_em IS NOT NULL,vendedor_id,treinador_id FROM vendas_loja WHERE academia_id=$1 AND id=$2 FOR UPDATE`, a, id).Scan(&o.valor, &o.estornada, &o.vendedor, &o.treinador)
	case "pagamento":
		err = tx.QueryRowContext(r.Context(), `SELECT m.valor_centavos,p.estornado_em IS NOT NULL FROM pagamentos p JOIN mensalidades m ON m.academia_id=p.academia_id AND m.id=p.mensalidade_id WHERE p.academia_id=$1 AND p.id=$2 FOR UPDATE OF p`, a, id).Scan(&o.valor, &o.estornada)
	default:
		return o, errInvalido
	}
	return o, err
}
func atribuir(r *http.Request, db *sql.DB, a int64, e comissaoEntrada) (any, int, error) {
	if e.OrigemID <= 0 || (e.Tipo != "venda" && e.Tipo != "pagamento") || (e.VendedorID == nil && e.TreinadorID == nil) || (e.VendedorID != nil && *e.VendedorID <= 0) || (e.TreinadorID != nil && *e.TreinadorID <= 0) {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	o, err := bloquearOrigem(r, tx, a, e.OrigemID, e.Tipo)
	if err != nil {
		return nil, 0, err
	}
	if o.estornada {
		return nil, 0, errConflito
	}
	if e.Tipo == "venda" && ((e.VendedorID != nil && (o.vendedor == nil || *e.VendedorID != *o.vendedor)) || (e.TreinadorID != nil && (o.treinador == nil || *e.TreinadorID != *o.treinador))) {
		return nil, 0, errInvalido
	}
	if e.VendedorID != nil {
		if err = validarVendedor(r, tx, a, *e.VendedorID); err != nil {
			return nil, 0, err
		}
	}
	if e.TreinadorID != nil {
		if err = validarTreinador(r, tx, a, *e.TreinadorID); err != nil {
			return nil, 0, err
		}
	}
	var c configuracao
	err = tx.QueryRowContext(r.Context(), `SELECT vendedor_pontos,treinador_pontos FROM configuracoes_comissoes_loja WHERE academia_id=$1 FOR SHARE`, a).Scan(&c.VendedorPontos, &c.TreinadorPontos)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, 0, errConflito
	}
	if err != nil {
		return nil, 0, err
	}
	var venda, pagamento *int64
	if e.Tipo == "venda" {
		venda = &e.OrigemID
	} else {
		pagamento = &e.OrigemID
	}
	var pontosUsados, valorUsado int64
	err = tx.QueryRowContext(r.Context(), `SELECT COALESCE(sum(pontos),0),COALESCE(sum(valor_centavos),0)
		FROM comissoes_loja WHERE academia_id=$1 AND (venda_id=$2 OR pagamento_id=$3)`, a, venda, pagamento).Scan(&pontosUsados, &valorUsado)
	if err != nil {
		return nil, 0, err
	}
	ids := []int64{}
	for _, p := range []struct {
		vendedor, treinador *int64
		pontos              int64
	}{
		{e.VendedorID, nil, c.VendedorPontos}, {nil, e.TreinadorID, c.TreinadorPontos},
	} {
		if p.vendedor == nil && p.treinador == nil {
			continue
		}
		var existente int64
		var vendedor, treinador *int64
		err = tx.QueryRowContext(r.Context(), `SELECT id,vendedor_id,treinador_id FROM comissoes_loja WHERE academia_id=$1 AND (venda_id=$2 OR pagamento_id=$3) AND (($4::bigint IS NOT NULL AND vendedor_id IS NOT NULL) OR ($5::bigint IS NOT NULL AND treinador_id IS NOT NULL))`, a, venda, pagamento, p.vendedor, p.treinador).Scan(&existente, &vendedor, &treinador)
		if err == nil {
			if (p.vendedor != nil && (vendedor == nil || *vendedor != *p.vendedor)) || (p.treinador != nil && (treinador == nil || *treinador != *p.treinador)) {
				return nil, 0, errConflito
			}
			ids = append(ids, existente)
			continue
		}
		if !errors.Is(err, sql.ErrNoRows) {
			return nil, 0, err
		}
		valor := calcularComissao(o.valor, p.pontos)
		if p.pontos == 0 || valor == 0 {
			return nil, 0, errConflito
		}
		if pontosUsados+p.pontos > 10000 || valorUsado+valor > o.valor {
			return nil, 0, errConflito
		}
		pontosUsados += p.pontos
		valorUsado += valor
		var id int64
		err = tx.QueryRowContext(r.Context(), `INSERT INTO comissoes_loja(academia_id,venda_id,pagamento_id,vendedor_id,treinador_id,pontos,base_centavos,valor_centavos)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, a, venda, pagamento, p.vendedor, p.treinador, p.pontos, o.valor, valor).Scan(&id)
		if err != nil {
			return nil, 0, err
		}
		ids = append(ids, id)
	}
	if err = tx.Commit(); err != nil {
		return nil, 0, err
	}
	return struct {
		IDs []int64 `json:"ids"`
	}{ids}, 200, nil
}
func acertar(r *http.Request, db *sql.DB, a, u, id int64, confirmado bool) (any, int, error) {
	if !confirmado {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	var venda, pagamento *int64
	err = tx.QueryRowContext(r.Context(), `SELECT venda_id,pagamento_id FROM comissoes_loja WHERE academia_id=$1 AND id=$2`, a, id).Scan(&venda, &pagamento)
	if err != nil {
		return nil, 0, err
	}
	tipo, origemID := "venda", venda
	if pagamento != nil {
		tipo, origemID = "pagamento", pagamento
	}
	o, err := bloquearOrigem(r, tx, a, *origemID, tipo)
	if err != nil {
		return nil, 0, err
	}
	if o.estornada {
		return nil, 0, errConflito
	}
	_, err = tx.ExecContext(r.Context(), `UPDATE comissoes_loja SET acertada_em=clock_timestamp(),acertada_por=$3 WHERE academia_id=$1 AND id=$2 AND acertada_em IS NULL`, a, id, u)
	if err != nil {
		return nil, 0, err
	}
	if err = tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, 200, nil
}

type comissao struct {
	ID            int64      `json:"id"`
	Tipo          string     `json:"tipo"`
	OrigemID      int64      `json:"origemId"`
	PessoaTipo    string     `json:"pessoaTipo"`
	PessoaID      int64      `json:"pessoaId"`
	Pontos        int64      `json:"pontos"`
	BaseCentavos  int64      `json:"baseCentavos"`
	ValorCentavos int64      `json:"valorCentavos"`
	RealizadaEm   time.Time  `json:"realizadaEm"`
	Status        string     `json:"status"`
	AcertadaEm    *time.Time `json:"acertadaEm"`
}
type totalPessoa struct {
	PessoaTipo    string `json:"pessoaTipo"`
	PessoaID      int64  `json:"pessoaId"`
	Status        string `json:"status"`
	ValorCentavos int64  `json:"valorCentavos"`
}

const baseComissoes = `WITH base AS (
 SELECT c.id,CASE WHEN c.venda_id IS NOT NULL THEN 'venda' ELSE 'pagamento' END tipo,
 COALESCE(c.venda_id,c.pagamento_id) origem_id,
 CASE WHEN c.vendedor_id IS NOT NULL THEN 'vendedor' ELSE 'treinador' END pessoa_tipo,
 COALESCE(c.vendedor_id,c.treinador_id) pessoa_id,c.pontos,c.base_centavos,c.valor_centavos,
 COALESCE(v.realizada_em,p.pago_em) realizada_em,c.acertada_em,
 CASE WHEN v.estornada_em IS NOT NULL OR p.estornado_em IS NOT NULL THEN 'estornada'
 WHEN c.acertada_em IS NOT NULL THEN 'acertada' ELSE 'pendente' END status
 FROM comissoes_loja c LEFT JOIN vendas_loja v ON v.academia_id=c.academia_id AND v.id=c.venda_id
 LEFT JOIN pagamentos p ON p.academia_id=c.academia_id AND p.id=c.pagamento_id
 WHERE c.academia_id=$1
 ), filtrada AS (SELECT * FROM base WHERE
 ($2='' OR pessoa_tipo=$2) AND ($3::bigint=0 OR pessoa_id=$3) AND ($4='' OR status=$4)
 AND ($5='' OR (realizada_em AT TIME ZONE (SELECT fuso FROM academias WHERE id=$1))::date >= NULLIF($5,'')::date)
 AND ($6='' OR (realizada_em AT TIME ZONE (SELECT fuso FROM academias WHERE id=$1))::date <= NULLIF($6,'')::date)
 ) `

func dataFiltro(s string) bool {
	if s == "" {
		return true
	}
	d, err := time.Parse("2006-01-02", s)
	return err == nil && d.Year() > 0 && d.Format("2006-01-02") == s
}
func listarComissoes(w http.ResponseWriter, r *http.Request, db *sql.DB, a int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	q := r.URL.Query()
	for _, k := range []string{"pessoaTipo", "pessoaId", "status", "inicio", "fim"} {
		if len(q[k]) > 1 {
			return nil, 0, errInvalido
		}
	}
	tipo, status, inicio, fim := q.Get("pessoaTipo"), q.Get("status"), q.Get("inicio"), q.Get("fim")
	if (tipo != "" && tipo != "vendedor" && tipo != "treinador") || (status != "" && status != "pendente" && status != "acertada" && status != "estornada") || !dataFiltro(inicio) || !dataFiltro(fim) || (inicio != "" && fim != "" && inicio > fim) {
		return nil, 0, errInvalido
	}
	pessoa, ok := web.OptionalID(w, r, "pessoaId")
	if !ok {
		return nil, 0, errCorpo
	}
	if pessoa > 0 && tipo == "" {
		return nil, 0, errInvalido
	}
	args := []any{a, tipo, pessoa, status, inicio, fim}
	var total int64
	if err := db.QueryRowContext(r.Context(), baseComissoes+"SELECT count(*) FROM filtrada", args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), baseComissoes+`SELECT id,tipo,origem_id,pessoa_tipo,pessoa_id,pontos,base_centavos,valor_centavos,realizada_em,status,acertada_em FROM filtrada ORDER BY realizada_em DESC,id DESC LIMIT $7 OFFSET $8`, append(args, size, int64(page)*int64(size))...)
	if err != nil {
		return nil, 0, err
	}
	itens := []comissao{}
	for rows.Next() {
		var c comissao
		if err = rows.Scan(&c.ID, &c.Tipo, &c.OrigemID, &c.PessoaTipo, &c.PessoaID, &c.Pontos, &c.BaseCentavos, &c.ValorCentavos, &c.RealizadaEm, &c.Status, &c.AcertadaEm); err != nil {
			rows.Close()
			return nil, 0, err
		}
		itens = append(itens, c)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, 0, err
	}
	// A soma usa os mesmos filtros da listagem, antes da paginação.
	rows, err = db.QueryContext(r.Context(), baseComissoes+`SELECT pessoa_tipo,pessoa_id,status,sum(valor_centavos)::bigint FROM filtrada GROUP BY pessoa_tipo,pessoa_id,status ORDER BY pessoa_tipo,pessoa_id,status`, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	totais := []totalPessoa{}
	for rows.Next() {
		var t totalPessoa
		if err = rows.Scan(&t.PessoaTipo, &t.PessoaID, &t.Status, &t.ValorCentavos); err != nil {
			return nil, 0, err
		}
		totais = append(totais, t)
	}
	return struct {
		Items  []comissao    `json:"items"`
		Total  int64         `json:"total"`
		Totais []totalPessoa `json:"totais"`
	}{itens, total, totais}, 200, rows.Err()
}

type recebimento struct {
	ID            int64     `json:"id"`
	ValorCentavos int64     `json:"valorCentavos"`
	PagoEm        time.Time `json:"pagoEm"`
}

func listarRecebimentos(w http.ResponseWriter, r *http.Request, db *sql.DB, a int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var total int64
	if err := db.QueryRowContext(r.Context(), `SELECT count(*) FROM pagamentos WHERE academia_id=$1 AND estornado_em IS NULL`, a).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT p.id,m.valor_centavos,p.pago_em FROM pagamentos p JOIN mensalidades m ON m.academia_id=p.academia_id AND m.id=p.mensalidade_id WHERE p.academia_id=$1 AND p.estornado_em IS NULL ORDER BY p.id DESC LIMIT $2 OFFSET $3`, a, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	itens := []recebimento{}
	for rows.Next() {
		var p recebimento
		if err = rows.Scan(&p.ID, &p.ValorCentavos, &p.PagoEm); err != nil {
			return nil, 0, err
		}
		itens = append(itens, p)
	}
	return lista[recebimento]{itens, total}, 200, rows.Err()
}
