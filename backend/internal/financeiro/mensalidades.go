package financeiro

import (
	"database/sql"
	"errors"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

func competenciaValida(competencia string) bool {
	mes, err := time.Parse("2006-01", competencia)
	return err == nil && mes.Year() > 0 && mes.Format("2006-01") == competencia
}

func gerarMensalidade(r *http.Request, db *sql.DB, academia, assinatura int64, competencia string) (any, int, error) {
	if !competenciaValida(competencia) {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	var inicio string
	var aluno, valor int64
	var duracao int
	var cancelamento, ajustado *time.Time
	var especial bool
	mes := competencia + "-01"
	err = tx.QueryRowContext(r.Context(), `SELECT inicio::text,aluno_id,duracao_meses,valor_centavos,cancelamento_efetivo,
		vencimentos_ajustados IS NOT NULL,(SELECT d FROM unnest(vencimentos_ajustados) d WHERE date_trunc('month',d)::date=$3::date)
		FROM assinaturas WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, assinatura, mes).
		Scan(&inicio, &aluno, &duracao, &valor, &cancelamento, &especial, &ajustado)
	if err != nil {
		return nil, 0, err
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `SELECT id FROM mensalidades
		WHERE academia_id=$1 AND assinatura_id=$2 AND competencia=$3::date`, academia, assinatura, mes).Scan(&id)
	if err == nil {
		return idResposta{id}, 200, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, 0, err
	}
	var pausa bool
	if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM pausas_matricula WHERE academia_id=$1 AND assinatura_id=$2)`, academia, assinatura).Scan(&pausa); err != nil {
		return nil, 0, err
	}
	if pausa {
		return nil, 0, errConflito
	}
	data, ok := dataCivil(inicio)
	if !ok {
		return nil, 0, errInvalido
	}
	venc, ok := vencimento(data, duracao, competencia)
	if especial {
		if ajustado == nil {
			return nil, 0, errConflito
		}
		venc = *ajustado
	} else if !ok {
		return nil, 0, errInvalido
	}
	if cancelamento != nil && !venc.Before(*cancelamento) {
		return nil, 0, errConflito
	}
	err = tx.QueryRowContext(r.Context(), `INSERT INTO mensalidades
		(academia_id,assinatura_id,aluno_id,competencia,vencimento,valor_centavos)
		VALUES ($1,$2,$3,$4::date,$5::date,$6) ON CONFLICT DO NOTHING RETURNING id`,
		academia, assinatura, aluno, mes, venc.Format("2006-01-02"), valor).Scan(&id)
	status := 201
	if errors.Is(err, sql.ErrNoRows) {
		status = 200
		err = tx.QueryRowContext(r.Context(), `SELECT id FROM mensalidades
			WHERE academia_id=$1 AND assinatura_id=$2 AND competencia=$3::date`, academia, assinatura, mes).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			return nil, 0, errConflito
		}
	}
	if err != nil {
		return nil, 0, err
	}
	if err := tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, status, nil
}

func gerarLote(r *http.Request, db *sql.DB, academia int64, competencia string) (any, int, error) {
	if !competenciaValida(competencia) {
		return nil, 0, errInvalido
	}
	rows, err := db.QueryContext(r.Context(), `SELECT id FROM assinaturas WHERE academia_id=$1
		AND CASE WHEN vencimentos_ajustados IS NULL THEN
			date_trunc('month',$2::date) >= date_trunc('month',inicio)
			AND date_trunc('month',$2::date) < date_trunc('month',inicio) + make_interval(months => duracao_meses)
		ELSE EXISTS(SELECT 1 FROM unnest(vencimentos_ajustados) d WHERE date_trunc('month',d)::date=$2::date) END
		ORDER BY id`, academia, competencia+"-01")
	if err != nil {
		return nil, 0, err
	}
	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, 0, err
		}
		ids = append(ids, id)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, 0, err
	}
	criadas := 0
	for _, id := range ids {
		_, status, err := gerarMensalidade(r, db, academia, id, competencia)
		if errors.Is(err, errConflito) {
			continue
		}
		if err != nil {
			return nil, 0, err
		}
		if status == 201 {
			criadas++
		}
	}
	return struct {
		Criadas int `json:"criadas"`
	}{criadas}, 200, nil
}

func autorizarAluno(r *http.Request, db *sql.DB, academia, usuario, aluno int64) error {
	var dono sql.NullInt64
	var equipe bool
	err := db.QueryRowContext(r.Context(), `SELECT a.usuario_id, EXISTS (
		SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p USING (academia_id,usuario_id)
		WHERE v.academia_id=$1 AND v.usuario_id=$3 AND v.ativo AND p.papel IN ('admin','recepcao'))
		FROM alunos a WHERE a.academia_id=$1 AND a.id=$2`, academia, aluno, usuario).Scan(&dono, &equipe)
	if err != nil {
		return err
	}
	if !equipe && (!dono.Valid || dono.Int64 != usuario) {
		return errProibido
	}
	return nil
}

type mensalidade struct {
	ID          int64  `json:"id"`
	Valor       int64  `json:"valorCentavos"`
	Vencimento  string `json:"vencimento"`
	Competencia string `json:"competencia"`
	Status      string `json:"status"`
}

func listarMensalidades(w http.ResponseWriter, r *http.Request, db *sql.DB, academia, usuario, aluno int64) (any, int, error) {
	if err := autorizarAluno(r, db, academia, usuario, aluno); err != nil {
		return nil, 0, err
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var total int64
	err := db.QueryRowContext(r.Context(), `SELECT count(*) FROM mensalidades m JOIN assinaturas s
		ON s.academia_id=m.academia_id AND s.id=m.assinatura_id
		WHERE m.academia_id=$1 AND s.aluno_id=$2`, academia, aluno).Scan(&total)
	if err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT m.id,m.valor_centavos,m.vencimento::text,
		to_char(m.competencia,'YYYY-MM'), CASE WHEN EXISTS (
			SELECT 1 FROM pagamentos p WHERE p.academia_id=m.academia_id AND p.mensalidade_id=m.id AND p.estornado_em IS NULL
		) THEN 'pago' WHEN m.vencimento < (now() AT TIME ZONE a.fuso)::date THEN 'atrasado' ELSE 'pendente' END
		FROM mensalidades m JOIN assinaturas s ON s.academia_id=m.academia_id AND s.id=m.assinatura_id
		JOIN academias a ON a.id=m.academia_id WHERE m.academia_id=$1 AND s.aluno_id=$2
		ORDER BY m.competencia DESC,m.id DESC LIMIT $3 OFFSET $4`, academia, aluno, size, page*size)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []mensalidade{}
	for rows.Next() {
		var item mensalidade
		if err := rows.Scan(&item.ID, &item.Valor, &item.Vencimento, &item.Competencia, &item.Status); err != nil {
			return nil, 0, err
		}
		items = append(items, item)
	}
	return lista[mensalidade]{items, total}, 200, rows.Err()
}
