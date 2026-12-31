package loja

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"

	"treinopp/backend/internal/web"
)

type vendaEntrada struct {
	ProdutoID   int64  `json:"produtoId"`
	Quantidade  int64  `json:"quantidade"`
	VendedorID  int64  `json:"vendedorId"`
	TreinadorID *int64 `json:"treinadorId,omitempty"`
}

func validarVendedor(r *http.Request, tx *sql.Tx, a, id int64) error {
	var encontrado int64
	err := tx.QueryRowContext(r.Context(), `SELECT v.usuario_id FROM vinculos v
		WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo AND EXISTS
		(SELECT 1 FROM papeis_do_vinculo p WHERE p.academia_id=v.academia_id
		 AND p.usuario_id=v.usuario_id AND p.papel IN ('admin','recepcao')) FOR SHARE OF v`, a, id).Scan(&encontrado)
	if errors.Is(err, sql.ErrNoRows) {
		return errInvalido
	}
	return err
}
func validarTreinador(r *http.Request, tx *sql.Tx, a, id int64) error {
	var encontrado int64
	err := tx.QueryRowContext(r.Context(), `SELECT id FROM treinadores WHERE academia_id=$1 AND id=$2
		AND status='ativo' FOR SHARE`, a, id).Scan(&encontrado)
	if errors.Is(err, sql.ErrNoRows) {
		return errInvalido
	}
	return err
}
func vender(r *http.Request, db *sql.DB, a, u int64, e vendaEntrada) (any, int, error) {
	k, err := chave(r)
	if err != nil {
		return nil, 0, err
	}
	if e.ProdutoID <= 0 || e.VendedorID <= 0 || e.Quantidade < 1 || e.Quantidade > 1000000 || (e.TreinadorID != nil && *e.TreinadorID <= 0) {
		return nil, 0, errInvalido
	}
	hash := resumo(e)
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	if err = bloquearChave(r, tx, a, u, "venda:"+k); err != nil {
		return nil, 0, err
	}
	var id int64
	var anterior string
	err = tx.QueryRowContext(r.Context(), `SELECT id,resumo FROM vendas_loja WHERE academia_id=$1 AND criado_por=$2 AND chave=$3`, a, u, k).Scan(&id, &anterior)
	if err == nil {
		if hash != anterior {
			return nil, 0, errConflito
		}
		return idResposta{id}, 200, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, 0, err
	}
	if err = validarVendedor(r, tx, a, e.VendedorID); err != nil {
		return nil, 0, err
	}
	if e.TreinadorID != nil {
		if err = validarTreinador(r, tx, a, *e.TreinadorID); err != nil {
			return nil, 0, err
		}
	}
	var saldo, preco int64
	if err = tx.QueryRowContext(r.Context(), `SELECT saldo,preco_centavos FROM produtos_loja WHERE academia_id=$1 AND id=$2 FOR UPDATE`, a, e.ProdutoID).Scan(&saldo, &preco); err != nil {
		return nil, 0, err
	}
	if saldo < e.Quantidade {
		return nil, 0, errConflito
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE produtos_loja SET saldo=saldo-$3 WHERE academia_id=$1 AND id=$2`, a, e.ProdutoID, e.Quantidade); err != nil {
		return nil, 0, err
	}
	err = tx.QueryRowContext(r.Context(), `INSERT INTO vendas_loja(academia_id,produto_id,vendedor_id,criado_por,treinador_id,quantidade,unitario_centavos,valor_centavos,chave,resumo)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, a, e.ProdutoID, e.VendedorID, u, e.TreinadorID, e.Quantidade, preco, preco*e.Quantidade, k, hash).Scan(&id)
	if err != nil {
		return nil, 0, err
	}
	if _, err = tx.ExecContext(r.Context(), `INSERT INTO movimentacoes_loja(academia_id,produto_id,usuario_id,variacao,motivo,venda_id,tipo) VALUES($1,$2,$3,$4,'Venda',$5,'venda')`, a, e.ProdutoID, u, -e.Quantidade, id); err != nil {
		return nil, 0, err
	}
	if err = tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, 201, nil
}
func estornarVenda(r *http.Request, db *sql.DB, a, u, id int64, motivo string) (any, int, error) {
	motivo = strings.TrimSpace(motivo)
	if !texto(motivo, 500) {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	var p, q int64
	var anterior *string
	err = tx.QueryRowContext(r.Context(), `SELECT produto_id,quantidade,motivo_estorno FROM vendas_loja WHERE academia_id=$1 AND id=$2 FOR UPDATE`, a, id).Scan(&p, &q, &anterior)
	if err != nil {
		return nil, 0, err
	}
	if anterior != nil {
		if *anterior != motivo {
			return nil, 0, errConflito
		}
		return idResposta{id}, 200, nil
	}
	var saldo int64
	if err = tx.QueryRowContext(r.Context(), `SELECT saldo FROM produtos_loja WHERE academia_id=$1 AND id=$2 FOR UPDATE`, a, p).Scan(&saldo); err != nil {
		return nil, 0, err
	}
	if saldo+q > 1000000000 {
		return nil, 0, errConflito
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE produtos_loja SET saldo=saldo+$3 WHERE academia_id=$1 AND id=$2`, a, p, q); err != nil {
		return nil, 0, err
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE vendas_loja SET estornada_em=clock_timestamp(),motivo_estorno=$3,estornada_por=$4 WHERE academia_id=$1 AND id=$2`, a, id, motivo, u); err != nil {
		return nil, 0, err
	}
	if _, err = tx.ExecContext(r.Context(), `INSERT INTO movimentacoes_loja(academia_id,produto_id,usuario_id,variacao,motivo,venda_id,tipo) VALUES($1,$2,$3,$4,$5,$6,'estorno')`, a, p, u, q, motivo, id); err != nil {
		return nil, 0, err
	}
	if err = tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, 200, nil
}

type venda struct {
	ID               int64      `json:"id"`
	ProdutoID        int64      `json:"produtoId"`
	ProdutoNome      string     `json:"produtoNome"`
	VendedorID       int64      `json:"vendedorId"`
	TreinadorID      *int64     `json:"treinadorId"`
	Quantidade       int64      `json:"quantidade"`
	UnitarioCentavos int64      `json:"unitarioCentavos"`
	ValorCentavos    int64      `json:"valorCentavos"`
	RealizadaEm      time.Time  `json:"realizadaEm"`
	EstornadaEm      *time.Time `json:"estornadaEm"`
	MotivoEstorno    *string    `json:"motivoEstorno"`
}

func listarVendas(w http.ResponseWriter, r *http.Request, db *sql.DB, a int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var total int64
	if err := db.QueryRowContext(r.Context(), `SELECT count(*) FROM vendas_loja WHERE academia_id=$1`, a).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT v.id,v.produto_id,p.nome,v.vendedor_id,v.treinador_id,v.quantidade,v.unitario_centavos,v.valor_centavos,v.realizada_em,v.estornada_em,v.motivo_estorno
 FROM vendas_loja v JOIN produtos_loja p ON p.academia_id=v.academia_id AND p.id=v.produto_id WHERE v.academia_id=$1 ORDER BY v.id DESC LIMIT $2 OFFSET $3`, a, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	itens := []venda{}
	for rows.Next() {
		var v venda
		if err := rows.Scan(&v.ID, &v.ProdutoID, &v.ProdutoNome, &v.VendedorID, &v.TreinadorID, &v.Quantidade, &v.UnitarioCentavos, &v.ValorCentavos, &v.RealizadaEm, &v.EstornadaEm, &v.MotivoEstorno); err != nil {
			return nil, 0, err
		}
		itens = append(itens, v)
	}
	return lista[venda]{itens, total}, 200, rows.Err()
}
