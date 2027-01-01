package financeiro

import (
	"database/sql"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

func criarAssinatura(r *http.Request, db *sql.DB, academia, aluno, plano int64, inicio string) (any, int, error) {
	if _, ok := dataCivil(inicio); !ok || aluno <= 0 || plano <= 0 {
		return nil, 0, errInvalido
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	var ativo bool
	err = tx.QueryRowContext(r.Context(), `SELECT p.ativo FROM planos p
		JOIN alunos a ON a.academia_id=p.academia_id AND a.id=$2
		WHERE p.academia_id=$1 AND p.id=$3 FOR UPDATE OF a FOR SHARE OF p`, academia, aluno, plano).Scan(&ativo)
	if err != nil {
		return nil, 0, err
	}
	if !ativo {
		return nil, 0, errConflito
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO assinaturas
		(academia_id,aluno_id,plano_id,inicio,fim,nome_plano,condicoes,valor_centavos,duracao_meses)
		SELECT $1,$2,id,$4::date,($4::date + make_interval(months => duracao_meses))::date - 1,
			nome,condicoes,valor_centavos,duracao_meses
		FROM planos WHERE academia_id=$1 AND id=$3 RETURNING id`, academia, aluno, plano, inicio).Scan(&id)
	if err != nil {
		return nil, 0, err
	}
	if err := tx.Commit(); err != nil {
		return nil, 0, err
	}
	return idResposta{id}, 201, nil
}

type assinatura struct {
	ID                int64      `json:"id"`
	PlanoID           int64      `json:"planoId"`
	Nome              string     `json:"nome"`
	Inicio            string     `json:"inicio"`
	Fim               string     `json:"fim"`
	Valor             int64      `json:"valorCentavos"`
	Duracao           int        `json:"duracaoMeses"`
	Condicoes         string     `json:"condicoes"`
	Ativa             bool       `json:"ativa"`
	CanceladaEm       *time.Time `json:"canceladaEm,omitempty"`
	Pausa             string     `json:"pausa,omitempty"`
	Retorno           string     `json:"retorno,omitempty"`
	Encerramento      string     `json:"encerramento,omitempty"`
	EncerradaDesde    string     `json:"encerradaDesde,omitempty"`
	ProximoVencimento string     `json:"proximoVencimento,omitempty"`
}

func listarAssinaturas(w http.ResponseWriter, r *http.Request, db *sql.DB, academia, usuario, aluno int64) (any, int, error) {
	if err := autorizarAluno(r, db, academia, usuario, aluno); err != nil {
		return nil, 0, err
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var total int64
	var situacao string
	var online bool
	if err := db.QueryRowContext(r.Context(), `SELECT count(*),acesso_atividades($1,$2),
		EXISTS(SELECT FROM mp_conexoes WHERE academia_id=$1 AND desconectado_em IS NULL)
		FROM assinaturas WHERE academia_id=$1 AND aluno_id=$2`, academia, aluno).Scan(&total, &situacao, &online); err != nil {
		return nil, 0, err
	}
	rows, err := db.QueryContext(r.Context(), `SELECT s.id,s.plano_id,s.nome_plano,s.inicio::text,s.fim::text,
		s.valor_centavos,s.duracao_meses,s.condicoes,s.cancelada_em,
		(p.id IS NULL AND s.inicio <= (now() AT TIME ZONE a.fuso)::date AND
		 (now() AT TIME ZONE a.fuso)::date < coalesce(s.cancelamento_efetivo,s.fim + 1)),
		coalesce(p.acao,''),coalesce(p.retorno::text,''),coalesce(f.acao,''),coalesce(s.cancelamento_efetivo::text,''),
		CASE WHEN p.id IS NULL AND s.cancelada_em IS NULL AND s.fim>=(now() AT TIME ZONE a.fuso)::date
		THEN coalesce((SELECT min(v.dia)::text FROM (
		  SELECT (s.inicio + make_interval(months=>i))::date AS dia
		  FROM generate_series(0,s.duracao_meses-1) i WHERE s.vencimentos_ajustados IS NULL
		  UNION ALL SELECT unnest(s.vencimentos_ajustados)
		) v WHERE v.dia BETWEEN (now() AT TIME ZONE a.fuso)::date AND s.fim
		  AND NOT EXISTS (SELECT 1 FROM mensalidades m WHERE m.academia_id=s.academia_id AND m.aluno_id=s.aluno_id
		  AND m.competencia=date_trunc('month',v.dia)::date)), '') ELSE '' END
		FROM assinaturas s JOIN academias a ON a.id=s.academia_id
		LEFT JOIN pausas_matricula p ON p.academia_id=s.academia_id AND p.assinatura_id=s.id
		   AND (now() AT TIME ZONE a.fuso)::date<=s.fim
		LEFT JOIN movimentos_matricula f ON f.academia_id=s.academia_id AND f.assinatura_id=s.id AND f.acao IN ('trocar','transferir')
		WHERE s.academia_id=$1 AND s.aluno_id=$2 ORDER BY s.inicio DESC,s.id DESC LIMIT $3 OFFSET $4`,
		academia, aluno, size, page*size)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	items := []assinatura{}
	for rows.Next() {
		var a assinatura
		if err := rows.Scan(&a.ID, &a.PlanoID, &a.Nome, &a.Inicio, &a.Fim, &a.Valor, &a.Duracao, &a.Condicoes, &a.CanceladaEm, &a.Ativa, &a.Pausa, &a.Retorno, &a.Encerramento, &a.EncerradaDesde, &a.ProximoVencimento); err != nil {
			return nil, 0, err
		}
		items = append(items, a)
	}
	return struct {
		lista[assinatura]
		Acesso          string `json:"acesso"`
		PagamentoOnline bool   `json:"pagamentoOnline"`
	}{lista[assinatura]{items, total}, situacao, online}, 200, rows.Err()
}

func cancelarAssinatura(r *http.Request, db *sql.DB, academia, id int64) (any, int, error) {
	var encontrado int64
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	// A mesma trava protege a criação de uma autorização de débito.
	err = tx.QueryRowContext(r.Context(), `SELECT id FROM assinaturas WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&encontrado)
	if err != nil {
		return nil, 0, err
	}
	var ativa bool
	err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM pausas_matricula WHERE academia_id=$1 AND assinatura_id=$2) OR EXISTS (SELECT 1 FROM mp_recorrencias
WHERE academia_id=$1 AND assinatura_id=$2 AND situacao<>'cancelada')`, academia, id).Scan(&ativa)
	if err != nil {
		return nil, 0, err
	}
	if ativa {
		return nil, 0, errConflito
	}
	err = tx.QueryRowContext(r.Context(), `UPDATE assinaturas s SET
		cancelada_em=coalesce(s.cancelada_em, clock_timestamp()),
		cancelamento_efetivo=coalesce(s.cancelamento_efetivo,
			greatest(s.inicio, least(s.fim + 1,
				(date_trunc('month',clock_timestamp() AT TIME ZONE a.fuso) + interval '1 month')::date)))
		FROM academias a WHERE s.academia_id=$1 AND s.id=$2 AND a.id=s.academia_id RETURNING s.id`,
		academia, id).Scan(&encontrado)
	if err != nil {
		return nil, 0, err
	}
	return nil, 204, tx.Commit()
}
