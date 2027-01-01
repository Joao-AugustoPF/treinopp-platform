package treinos

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

func (a *api) autorizarAluno(r *http.Request, academia, usuario, aluno int64, avaliacao bool) error {
	var titular sql.NullInt64
	err := a.db.QueryRowContext(r.Context(), `SELECT usuario_id FROM alunos WHERE academia_id=$1 AND id=$2`, academia, aluno).Scan(&titular)
	if err != nil {
		return err
	}
	if titular.Valid && titular.Int64 == usuario {
		return nil
	}
	var equipe bool
	err = a.db.QueryRowContext(r.Context(), `SELECT EXISTS (SELECT 1 FROM papeis_do_vinculo
        WHERE academia_id=$1 AND usuario_id=$2 AND (papel='admin' OR ($3 AND papel='recepcao') OR
        (papel='treinador' AND EXISTS (SELECT 1 FROM alunos a JOIN treinadores t
        ON t.academia_id=a.academia_id AND t.id=a.treinador_id WHERE a.academia_id=$1 AND a.id=$4 AND t.usuario_id=$2))))`,
		academia, usuario, avaliacao, aluno).Scan(&equipe)
	if err != nil {
		return err
	}
	if !equipe {
		return errNegado
	}
	return nil
}

type serieRealizada struct {
	ExercicioID int64      `json:"exercicioId"`
	Serie       int        `json:"serie"`
	Repeticoes  int        `json:"repeticoes"`
	PesoGramas  int        `json:"pesoGramas"`
	RealizadaEm *time.Time `json:"realizadaEm,omitempty"`
}

func (a *api) obterTreino(w http.ResponseWriter, r *http.Request) (academia, id int64, ok bool) {
	academia, usuario, ok := a.membro(w, r)
	if !ok {
		return 0, 0, false
	}
	id, ok = idRota(w, r, "treinoId")
	if !ok {
		return 0, 0, false
	}
	var aluno int64
	var bloqueado bool
	err := a.db.QueryRowContext(r.Context(), `SELECT t.aluno_id,
		t.concluido_em IS NULL AND a.usuario_id IS NOT DISTINCT FROM $3
		AND acesso_atividades(t.academia_id,t.aluno_id)<>'liberado'
		FROM treinos t JOIN alunos a ON a.academia_id=t.academia_id AND a.id=t.aluno_id
		WHERE t.academia_id=$1 AND t.id=$2`, academia, id, usuario).Scan(&aluno, &bloqueado)
	if err == nil && bloqueado {
		err = errNegado
	}
	if err == nil {
		err = a.autorizarAluno(r, academia, usuario, aluno, false)
	}
	if err != nil {
		responderErro(w, err)
		return 0, 0, false
	}
	return academia, id, true
}

func (a *api) detalhar(w http.ResponseWriter, r *http.Request) {
	academia, id, ok := a.obterTreino(w, r)
	if !ok {
		return
	}
	tx, err := a.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	var nome, tipo, orientacoes string
	var aluno, modelo int64
	var frequencia int
	var criado, atualizado time.Time
	var concluido *time.Time
	err = tx.QueryRowContext(r.Context(), `SELECT nome,aluno_id,modelo_id,tipo,frequencia_semanal,orientacoes,criado_em,atualizado_em,concluido_em
        FROM treinos WHERE academia_id=$1 AND id=$2`, academia, id).Scan(&nome, &aluno, &modelo, &tipo, &frequencia, &orientacoes, &criado, &atualizado, &concluido)
	if err != nil {
		responderErro(w, err)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT exercicio_id,nome,descricao,series,repeticoes,peso_gramas,
		descanso_segundos,orientacoes,equipamento_id,ficha,video_id FROM treino_exercicios WHERE academia_id=$1 AND treino_id=$2 ORDER BY posicao`, academia, id)
	if err != nil {
		responderErro(w, err)
		return
	}
	exercicios := make([]exercicioSnapshot, 0)
	for rows.Next() {
		var e exercicioSnapshot
		var ficha []byte
		if err = rows.Scan(&e.ExercicioID, &e.Nome, &e.Descricao, &e.Series, &e.Repeticoes, &e.PesoGramas, &e.DescansoSegundos, &e.Orientacoes, &e.EquipamentoID, &ficha, &e.VideoID); err != nil {
			rows.Close()
			responderErro(w, err)
			return
		}
		if len(ficha) > 0 {
			e.MoveKit = json.RawMessage(ficha)
		}
		exercicios = append(exercicios, e)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		responderErro(w, err)
		return
	}
	rows, err = tx.QueryContext(r.Context(), `SELECT s.exercicio_id,s.serie,s.repeticoes,s.peso_gramas,s.realizada_em
        FROM series_realizadas s JOIN treino_exercicios e ON e.academia_id=s.academia_id AND e.treino_id=s.treino_id AND e.exercicio_id=s.exercicio_id
        WHERE s.academia_id=$1 AND s.treino_id=$2 ORDER BY e.posicao,s.serie`, academia, id)
	if err != nil {
		responderErro(w, err)
		return
	}
	defer rows.Close()
	series := make([]serieRealizada, 0)
	for rows.Next() {
		var s serieRealizada
		if err = rows.Scan(&s.ExercicioID, &s.Serie, &s.Repeticoes, &s.PesoGramas, &s.RealizadaEm); err != nil {
			responderErro(w, err)
			return
		}
		series = append(series, s)
	}
	if err = rows.Err(); err != nil {
		responderErro(w, err)
		return
	}
	status := "pendente"
	if len(series) > 0 {
		status = "em_andamento"
	}
	if concluido != nil {
		status = "concluido"
	}
	web.JSON(w, 200, map[string]any{"id": id, "nome": nome, "alunoId": aluno, "modeloId": modelo, "tipo": tipo,
		"frequenciaSemanal": frequencia, "orientacoes": orientacoes, "criadoEm": criado, "atualizadoEm": atualizado,
		"concluidoEm": concluido, "status": status, "exercicios": exercicios, "seriesRealizadas": series})
}

func (a *api) registrarSerie(w http.ResponseWriter, r *http.Request) {
	academia, id, ok := a.obterTreino(w, r)
	if !ok {
		return
	}
	var s serieRealizada
	// O instante é definido pelo servidor e não é aceito como entrada.
	var entrada struct {
		ExercicioID int64 `json:"exercicioId"`
		Serie       int   `json:"serie"`
		Repeticoes  int   `json:"repeticoes"`
		PesoGramas  int   `json:"pesoGramas"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	s = serieRealizada{ExercicioID: entrada.ExercicioID, Serie: entrada.Serie, Repeticoes: entrada.Repeticoes, PesoGramas: entrada.PesoGramas}
	if s.ExercicioID <= 0 || s.Serie < 1 || s.Serie > 100 || !cargaValida(s.Repeticoes, s.PesoGramas) {
		responderErro(w, errDados)
		return
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	var concluido bool
	err = tx.QueryRowContext(r.Context(), `SELECT concluido_em IS NOT NULL OR acesso_atividades(academia_id,aluno_id)<>'liberado'
		FROM treinos WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&concluido)
	if err != nil {
		responderErro(w, err)
		return
	}
	if concluido {
		responderErro(w, errConflito)
		return
	}
	var serieID int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO series_realizadas (academia_id,treino_id,exercicio_id,serie,repeticoes,peso_gramas)
        SELECT $1,$2,exercicio_id,$4,$5,$6 FROM treino_exercicios
        WHERE academia_id=$1 AND treino_id=$2 AND exercicio_id=$3 AND series >= $4 RETURNING id`,
		academia, id, s.ExercicioID, s.Serie, s.Repeticoes, s.PesoGramas).Scan(&serieID)
	if errors.Is(err, sql.ErrNoRows) {
		responderErro(w, errDados)
		return
	}
	if err != nil {
		responderErro(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		responderErro(w, err)
		return
	}
	criado(w, serieID)
}

func (a *api) concluirTreino(w http.ResponseWriter, r *http.Request) {
	academia, id, ok := a.obterTreino(w, r)
	if !ok {
		return
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	var concluido, liberado bool
	err = tx.QueryRowContext(r.Context(), `SELECT concluido_em IS NOT NULL,acesso_atividades(academia_id,aluno_id)='liberado'
		FROM treinos WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&concluido, &liberado)
	if err == nil && !concluido && !liberado {
		err = errConflito
	}
	if err != nil {
		responderErro(w, err)
		return
	}
	if !concluido {
		var faltam bool
		err = tx.QueryRowContext(r.Context(), `SELECT EXISTS (SELECT 1 FROM treino_exercicios e WHERE e.academia_id=$1 AND e.treino_id=$2
            AND e.series > (SELECT count(*) FROM series_realizadas s WHERE s.academia_id=e.academia_id AND s.treino_id=e.treino_id AND s.exercicio_id=e.exercicio_id))`, academia, id).Scan(&faltam)
		if err != nil {
			responderErro(w, err)
			return
		}
		if faltam {
			responderErro(w, errConflito)
			return
		}
		_, err = tx.ExecContext(r.Context(), `UPDATE treinos SET concluido_em=clock_timestamp(),atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id)
		if err != nil {
			responderErro(w, err)
			return
		}
	}
	if err = tx.Commit(); err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

func (a *api) listarTreinos(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := a.membro(w, r)
	if !ok {
		return
	}
	aluno, ok := idRota(w, r, "alunoId")
	if !ok {
		return
	}
	if err := a.autorizarAluno(r, academia, usuario, aluno, false); err != nil {
		responderErro(w, err)
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	// A equipe ainda pode preparar prescrições. O aluno mantém o histórico concluído.
	var historico bool
	err := a.db.QueryRowContext(r.Context(), `SELECT usuario_id IS NOT DISTINCT FROM $3
		AND acesso_atividades(academia_id,id)<>'liberado' FROM alunos WHERE academia_id=$1 AND id=$2`,
		academia, aluno, usuario).Scan(&historico)
	if err != nil {
		responderErro(w, err)
		return
	}
	const filtro = ` FROM treinos t WHERE t.academia_id=$1 AND t.aluno_id=$2 AND (NOT $3 OR t.concluido_em IS NOT NULL)`
	var total int64
	err = a.db.QueryRowContext(r.Context(), `SELECT count(*)`+filtro, academia, aluno, historico).Scan(&total)
	if err != nil {
		responderErro(w, err)
		return
	}
	rows, err := a.db.QueryContext(r.Context(), `SELECT t.id,t.nome,t.modelo_id,t.tipo,t.frequencia_semanal,t.criado_em,t.atualizado_em,t.concluido_em,
		CASE WHEN t.concluido_em IS NOT NULL THEN 'concluido' WHEN EXISTS (SELECT 1 FROM series_realizadas s
		WHERE s.academia_id=t.academia_id AND s.treino_id=t.id) THEN 'em_andamento' ELSE 'pendente' END
		`+filtro+` ORDER BY t.id DESC LIMIT $4 OFFSET $5`, academia, aluno, historico, size, int64(page)*int64(size))
	if err != nil {
		responderErro(w, err)
		return
	}
	defer rows.Close()
	itens := make([]map[string]any, 0, size)
	for rows.Next() {
		var id, modelo int64
		var nome, tipo, status string
		var frequencia int
		var criado, atualizado time.Time
		var concluido *time.Time
		if err = rows.Scan(&id, &nome, &modelo, &tipo, &frequencia, &criado, &atualizado, &concluido, &status); err != nil {
			responderErro(w, err)
			return
		}
		itens = append(itens, map[string]any{"id": id, "nome": nome, "modeloId": modelo, "tipo": tipo, "frequenciaSemanal": frequencia,
			"criadoEm": criado, "atualizadoEm": atualizado, "concluidoEm": concluido, "status": status})
	}
	if err = rows.Err(); err != nil {
		responderErro(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": itens, "total": total})
}
