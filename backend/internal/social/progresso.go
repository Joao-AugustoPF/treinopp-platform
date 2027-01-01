package social

import (
	"database/sql"
	"encoding/json"
	"net/http"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

// A linha do aluno permanece bloqueada durante a operação para proteger a atribuição do profissional.
func autorizarProgresso(tx *sql.Tx, r *http.Request, academia, aluno, usuario int64) error {
	var titular sql.NullInt64
	var treinadorID sql.NullInt64
	err := tx.QueryRowContext(r.Context(), `SELECT usuario_id,treinador_id FROM alunos
        WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, aluno).Scan(&titular, &treinadorID)
	if err != nil {
		return err
	}
	var proprio bool
	if titular.Valid && titular.Int64 == usuario {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			return errNegado
		}
		err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM papeis_do_vinculo
            WHERE academia_id=$1 AND usuario_id=$2 AND papel='aluno')`, academia, usuario).Scan(&proprio)
		if err != nil {
			return err
		}
		if proprio {
			return nil
		}
	}
	if !treinadorID.Valid {
		return errNegado
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `SELECT t.id FROM treinadores t
        JOIN vinculos v ON v.academia_id=t.academia_id AND v.usuario_id=t.usuario_id AND v.ativo
        JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id AND p.papel='treinador'
        WHERE t.academia_id=$1 AND t.id=$2 AND t.usuario_id=$3 AND t.status='ativo'
        FOR SHARE OF t,v`, academia, treinadorID.Int64, usuario).Scan(&id)
	if err == sql.ErrNoRows {
		return errNegado
	}
	return err
}

func (h handlers) iniciarProgresso(w http.ResponseWriter, r *http.Request) (*sql.Tx, int64, int64, int64, bool) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return nil, 0, 0, 0, false
	}
	aluno, ok := idRota(w, r, "alunoId")
	if !ok {
		return nil, 0, 0, 0, false
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return nil, 0, 0, 0, false
	}
	if falha(w, autorizarProgresso(tx, r, academia, aluno, usuario)) {
		_ = tx.Rollback()
		return nil, 0, 0, 0, false
	}
	return tx, academia, aluno, usuario, true
}

const colMetrica = `id,tipo,valor,unidade,registrado_em,avaliacao_id`

func lerMetrica(row scanner) (registroMetrica, error) {
	var m registroMetrica
	err := row.Scan(&m.ID, &m.Tipo, &m.Valor, &m.Unidade, &m.RegistradoEm, &m.AvaliacaoID)
	m.RegistradoEm = m.RegistradoEm.UTC()
	return m, err
}
func inserirMetrica(tx *sql.Tx, r *http.Request, academia, aluno, usuario int64, avaliacaoID *int64, m novaMetrica) (registroMetrica, error) {
	return lerMetrica(tx.QueryRowContext(r.Context(), `INSERT INTO metricas_fisicas
        (academia_id,aluno_id,autor_usuario_id,avaliacao_id,tipo,valor,unidade,registrado_em)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING `+colMetrica,
		academia, aluno, usuario, avaliacaoID, m.Tipo, m.Valor, m.Unidade, m.RegistradoEm.Time))
}
func (h handlers) criarMetrica(w http.ResponseWriter, r *http.Request) {
	tx, academia, aluno, usuario, ok := h.iniciarProgresso(w, r)
	if !ok {
		return
	}
	defer tx.Rollback()
	var m novaMetrica
	if !web.Decode(w, r, &m) {
		return
	}
	if !m.valida() || !dataValida(m.RegistradoEm.Time) {
		web.Error(w, 400, "metrica_invalida", "Dados da métrica inválidos.")
		return
	}
	registro, err := inserirMetrica(tx, r, academia, aluno, usuario, nil, m)
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	web.JSON(w, 201, registro)
}
func (h handlers) metricas(w http.ResponseWriter, r *http.Request) {
	tx, academia, aluno, _, ok := h.iniciarProgresso(w, r)
	if !ok {
		return
	}
	defer tx.Rollback()
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	var total int64
	err := tx.QueryRowContext(r.Context(), `SELECT count(*) FROM metricas_fisicas WHERE academia_id=$1 AND aluno_id=$2`, academia, aluno).Scan(&total)
	if falha(w, err) {
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT `+colMetrica+` FROM metricas_fisicas
        WHERE academia_id=$1 AND aluno_id=$2 ORDER BY registrado_em DESC,id DESC LIMIT $3 OFFSET $4`, academia, aluno, size, page*size)
	if falha(w, err) {
		return
	}
	itens := []registroMetrica{}
	for rows.Next() {
		m, err := lerMetrica(rows)
		if falha(w, err) {
			rows.Close()
			return
		}
		itens = append(itens, m)
	}
	err = rows.Err()
	rows.Close()
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	web.JSON(w, 200, struct {
		Items []registroMetrica `json:"items"`
		Total int64             `json:"total"`
	}{itens, total})
}
func (h handlers) criarAvaliacao(w http.ResponseWriter, r *http.Request) {
	tx, academia, aluno, usuario, ok := h.iniciarProgresso(w, r)
	if !ok {
		return
	}
	defer tx.Rollback()
	var entrada novaAvaliacao
	if !web.Decode(w, r, &entrada) {
		return
	}
	if !entrada.valida() {
		web.Error(w, 400, "avaliacao_invalida", "Dados da avaliação inválidos.")
		return
	}
	a := avaliacao{Data: entrada.Data.Time, Observacoes: entrada.Observacoes, Metricas: []registroMetrica{}}
	err := tx.QueryRowContext(r.Context(), `INSERT INTO avaliacoes_fisicas (academia_id,aluno_id,autor_usuario_id,data,observacoes)
        VALUES ($1,$2,$3,$4,NULLIF($5,'')) RETURNING id`, academia, aluno, usuario, a.Data, a.Observacoes).Scan(&a.ID)
	if falha(w, err) {
		return
	}
	for _, m := range entrada.Metricas {
		registro, err := inserirMetrica(tx, r, academia, aluno, usuario, &a.ID, novaMetrica{metricaEntrada: m, RegistradoEm: instante{a.Data}})
		if falha(w, err) {
			return
		}
		a.Metricas = append(a.Metricas, registro)
	}
	if falha(w, tx.Commit()) {
		return
	}
	web.JSON(w, 201, a)
}
func (h handlers) avaliacoes(w http.ResponseWriter, r *http.Request) {
	tx, academia, aluno, _, ok := h.iniciarProgresso(w, r)
	if !ok {
		return
	}
	defer tx.Rollback()
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	var total int64
	err := tx.QueryRowContext(r.Context(), `SELECT count(*) FROM avaliacoes_fisicas WHERE academia_id=$1 AND aluno_id=$2`, academia, aluno).Scan(&total)
	if falha(w, err) {
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT a.id,a.data,COALESCE(a.observacoes,''),
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'tipo',m.tipo,'valor',m.valor,'unidade',m.unidade,
            'registradoEm',m.registrado_em,'avaliacaoId',m.avaliacao_id) ORDER BY m.id)
            FROM metricas_fisicas m WHERE m.academia_id=a.academia_id AND m.aluno_id=a.aluno_id AND m.avaliacao_id=a.id),'[]'::jsonb)
        FROM avaliacoes_fisicas a WHERE a.academia_id=$1 AND a.aluno_id=$2
        ORDER BY a.data DESC,a.id DESC LIMIT $3 OFFSET $4`, academia, aluno, size, page*size)
	if falha(w, err) {
		return
	}
	itens := []avaliacao{}
	for rows.Next() {
		var a avaliacao
		var metricas []byte
		if falha(w, rows.Scan(&a.ID, &a.Data, &a.Observacoes, &metricas)) {
			rows.Close()
			return
		}
		if falha(w, json.Unmarshal(metricas, &a.Metricas)) {
			rows.Close()
			return
		}
		a.Data = a.Data.UTC()
		itens = append(itens, a)
	}
	err = rows.Err()
	rows.Close()
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	web.JSON(w, 200, struct {
		Items []avaliacao `json:"items"`
		Total int64       `json:"total"`
	}{itens, total})
}
