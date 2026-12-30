package financeiro

import (
	"database/sql"
	"net/http"
	"strings"
	"time"

	"treinopp/backend/internal/web"
)

func bloquearMensalidade(r *http.Request, tx *sql.Tx, academia, id int64) error {
	var found int64
	return tx.QueryRowContext(r.Context(), `SELECT id FROM mensalidades
		WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&found)
}

func pagar(r *http.Request, db *sql.DB, academia, mensalidade, usuario int64, forma, motivo string) (any, int, error) {
	if motivo == "" {
		motivo = "Baixa manual"
	}
	motivo = strings.TrimSpace(motivo)
	if !formaValida(forma) || !textoValido(motivo, 500) || usuario <= 0 {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	// Trave a assinatura antes da mensalidade para serializar a reserva de débito.
	var assinatura int64
	if err := tx.QueryRowContext(r.Context(), `SELECT s.id FROM assinaturas s JOIN mensalidades m
 ON m.academia_id=s.academia_id AND m.assinatura_id=s.id
 WHERE s.academia_id=$1 AND m.id=$2 FOR UPDATE OF s`, academia, mensalidade).Scan(&assinatura); err != nil {
		return nil, 0, err
	}
	if err := bloquearMensalidade(r, tx, academia, mensalidade); err != nil {
		return nil, 0, err
	}
	var ativo bool
	if err := tx.QueryRowContext(r.Context(), `SELECT EXISTS (SELECT 1 FROM pagamentos
		WHERE academia_id=$1 AND mensalidade_id=$2 AND estornado_em IS NULL)
OR EXISTS (SELECT 1 FROM mp_recorrencias r JOIN mensalidades m ON m.academia_id=r.academia_id
 AND m.assinatura_id=r.assinatura_id AND m.competencia BETWEEN r.primeira_competencia AND r.ultima_competencia
 WHERE r.academia_id=$1 AND m.id=$2 AND r.situacao<>'cancelada')`, academia, mensalidade).Scan(&ativo); err != nil {
		return nil, 0, err
	}
	if ativo {
		return nil, 0, errConflito
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO pagamentos
		(academia_id,mensalidade_id,forma,origem,baixado_por,motivo_baixa)
		VALUES ($1,$2,$3,'manual',$4,$5) RETURNING id`, academia, mensalidade, forma, usuario, motivo).Scan(&id)
	if err != nil {
		return nil, 0, err
	}
	if err := tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, 201, nil
}

func estornar(r *http.Request, db *sql.DB, academia, pagamento, usuario int64, motivo string) (any, int, error) {
	motivo = strings.TrimSpace(motivo)
	if !textoValido(motivo, 500) || usuario <= 0 {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	var mensalidade int64
	err = tx.QueryRowContext(r.Context(), "SELECT mensalidade_id FROM pagamentos WHERE academia_id=$1 AND id=$2", academia, pagamento).Scan(&mensalidade)
	if err != nil {
		return nil, 0, err
	}
	if err := bloquearMensalidade(r, tx, academia, mensalidade); err != nil {
		return nil, 0, err
	}
	result, err := tx.ExecContext(r.Context(), `UPDATE pagamentos SET estornado_em=clock_timestamp(),motivo_estorno=$3,estornado_por=$4
		WHERE academia_id=$1 AND id=$2 AND estornado_em IS NULL AND origem='manual'`, academia, pagamento, motivo, usuario)
	if err != nil {
		return nil, 0, err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return nil, 0, err
	}
	if n == 0 {
		return nil, 0, errConflito
	}
	if err := tx.Commit(); err != nil {
		return nil, 0, err
	}
	return nil, 204, nil
}

type pagamento struct {
	ID           int64      `json:"id"`
	Forma        string     `json:"forma"`
	PagoEm       time.Time  `json:"pagoEm"`
	EstornadoEm  *time.Time `json:"estornadoEm"`
	Motivo       *string    `json:"motivoEstorno"`
	Origem       string     `json:"origem"`
	BaixadoPor   *int64     `json:"baixadoPor,omitempty"`
	EstornadoPor *int64     `json:"estornadoPor,omitempty"`
	MotivoBaixa  *string    `json:"motivoBaixa,omitempty"`
}

func listarPagamentos(w http.ResponseWriter, r *http.Request, db *sql.DB, academia, usuario, mensalidade int64) (any, int, error) {
	var aluno int64
	err := db.QueryRowContext(r.Context(), `SELECT s.aluno_id FROM mensalidades m JOIN assinaturas s
		ON s.academia_id=m.academia_id AND s.id=m.assinatura_id WHERE m.academia_id=$1 AND m.id=$2`, academia, mensalidade).Scan(&aluno)
	if err != nil {
		return nil, 0, err
	}
	if err := autorizarAluno(r, db, academia, usuario, aluno); err != nil {
		return nil, 0, err
	}
	var equipe bool
	if err := db.QueryRowContext(r.Context(), `SELECT EXISTS (SELECT 1 FROM vinculos v
		JOIN papeis_do_vinculo p USING (academia_id,usuario_id)
		WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo AND p.papel IN ('admin','recepcao'))`,
		academia, usuario).Scan(&equipe); err != nil {
		return nil, 0, err
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var total int64
	if err := db.QueryRowContext(r.Context(), "SELECT count(*) FROM pagamentos WHERE academia_id=$1 AND mensalidade_id=$2", academia, mensalidade).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT id,forma,pago_em,estornado_em,motivo_estorno,origem,
		baixado_por,estornado_por,motivo_baixa FROM pagamentos
		WHERE academia_id=$1 AND mensalidade_id=$2 ORDER BY id DESC LIMIT $3 OFFSET $4`, academia, mensalidade, size, page*size)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []pagamento{}
	for rows.Next() {
		var item pagamento
		if err := rows.Scan(&item.ID, &item.Forma, &item.PagoEm, &item.EstornadoEm, &item.Motivo,
			&item.Origem, &item.BaixadoPor, &item.EstornadoPor, &item.MotivoBaixa); err != nil {
			return nil, 0, err
		}
		if !equipe {
			item.BaixadoPor, item.EstornadoPor, item.MotivoBaixa = nil, nil, nil
		}
		items = append(items, item)
	}
	return lista[pagamento]{items, total}, 200, rows.Err()
}
