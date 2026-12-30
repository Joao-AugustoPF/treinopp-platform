package treinos

import (
	"database/sql"
	"net/http"

	"treinopp/backend/internal/web"
)

type atribuicao struct {
	AlunoID  int64 `json:"alunoId"`
	ModeloID int64 `json:"modeloId"`
}

func (a *api) atribuir(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	var entrada atribuicao
	if !web.Decode(w, r, &entrada) {
		return
	}
	if entrada.AlunoID <= 0 || entrada.ModeloID <= 0 {
		responderErro(w, errDados)
		return
	}
	if err := a.autorizarAluno(r, academia, usuario, entrada.AlunoID, false); err != nil {
		responderErro(w, err)
		return
	}
	id, err := a.copiarTreino(r, academia, entrada)
	if err != nil {
		responderErro(w, err)
		return
	}
	criado(w, id)
}

func (a *api) copiarTreino(r *http.Request, academia int64, entrada atribuicao) (int64, error) {
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	var nome, tipo, orientacoes string
	var frequencia int
	var arquivado bool
	err = tx.QueryRowContext(r.Context(), `SELECT nome,tipo,frequencia_semanal,orientacoes,arquivado_em IS NOT NULL
        FROM modelos_treino WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, entrada.ModeloID).
		Scan(&nome, &tipo, &frequencia, &orientacoes, &arquivado)
	if err != nil {
		return 0, err
	}
	if arquivado {
		return 0, errConflito
	}
	if err = alunoAtivo(r, tx, academia, entrada.AlunoID); err != nil {
		return 0, err
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT exercicio_id,series,repeticoes,peso_gramas,descanso_segundos,orientacoes,equipamento_id
        FROM modelos_treino_exercicios WHERE academia_id=$1 AND modelo_id=$2 ORDER BY posicao`, academia, entrada.ModeloID)
	if err != nil {
		return 0, err
	}
	itens := make([]prescricao, 0)
	for rows.Next() {
		var e prescricao
		if err = rows.Scan(&e.ExercicioID, &e.Series, &e.Repeticoes, &e.PesoGramas, &e.DescansoSegundos, &e.Orientacoes, &e.EquipamentoID); err != nil {
			rows.Close()
			return 0, err
		}
		itens = append(itens, e)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return 0, err
	}
	if len(itens) == 0 {
		return 0, errConflito
	}
	if err = validarReferencias(r, tx, academia, itens, nil); err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome,tipo,frequencia_semanal,orientacoes)
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, academia, entrada.AlunoID, entrada.ModeloID, nome, tipo, frequencia, orientacoes).Scan(&id)
	if err != nil {
		return 0, err
	}
	for pos, e := range itens {
		if err = gravarExercicio(r, tx, academia, id, pos, e); err != nil {
			return 0, err
		}
	}
	if err = tx.Commit(); err != nil {
		return 0, err
	}
	return id, nil
}

func alunoAtivo(r *http.Request, tx *sql.Tx, academia, aluno int64) error {
	var status string
	var ativo bool
	err := tx.QueryRowContext(r.Context(), `SELECT a.status,COALESCE(v.ativo,true) FROM alunos a
        LEFT JOIN vinculos v ON v.academia_id=a.academia_id AND v.usuario_id=a.usuario_id
        WHERE a.academia_id=$1 AND a.id=$2 FOR SHARE OF a`, academia, aluno).Scan(&status, &ativo)
	if err != nil {
		return err
	}
	if status != "ativo" || !ativo {
		return errConflito
	}
	return nil
}

func gravarExercicio(r *http.Request, tx *sql.Tx, academia, treino int64, pos int, e prescricao) error {
	_, err := tx.ExecContext(r.Context(), `INSERT INTO treino_exercicios
		(academia_id,treino_id,exercicio_id,nome,descricao,ficha,posicao,series,repeticoes,peso_gramas,descanso_segundos,orientacoes,equipamento_id,video_id)
		SELECT $1,$2,e.id,e.nome,COALESCE(e.descricao,''),c.ficha,$4,$5,$6,$7,$8,$9,$10,e.video_id
        FROM exercicios e LEFT JOIN catalogo_movekit c ON c.id=e.movekit_id WHERE e.academia_id=$1 AND e.id=$3`,
		academia, treino, e.ExercicioID, pos, e.Series, e.Repeticoes, e.PesoGramas, e.DescansoSegundos, e.Orientacoes, e.EquipamentoID)
	return err
}

// Séries registradas mantêm sua referência e seus valores ao editar a prescrição.
func (a *api) editarTreino(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "treinoId")
	if !ok {
		return
	}
	var aluno int64
	if err := a.db.QueryRowContext(r.Context(), `SELECT aluno_id FROM treinos WHERE academia_id=$1 AND id=$2`, academia, id).Scan(&aluno); err != nil {
		responderErro(w, err)
		return
	}
	if err := a.autorizarAluno(r, academia, usuario, aluno, false); err != nil {
		responderErro(w, err)
		return
	}
	var m modelo
	if !web.Decode(w, r, &m) {
		return
	}
	if !m.valido() {
		responderErro(w, errDados)
		return
	}
	if err := a.salvarEdicaoTreino(r, academia, id, m); err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

func (a *api) salvarEdicaoTreino(r *http.Request, academia, id int64, m modelo) error {
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var concluido bool
	err = tx.QueryRowContext(r.Context(), `SELECT concluido_em IS NOT NULL FROM treinos WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&concluido)
	if err != nil {
		return err
	}
	if concluido {
		return errConflito
	}
	// As referências existentes pertencem à cópia do aluno, mesmo após arquivamento.
	rows, err := tx.QueryContext(r.Context(), `SELECT e.exercicio_id,COALESCE(e.equipamento_id,0),COALESCE(max(s.serie),0)
		FROM treino_exercicios e LEFT JOIN series_realizadas s
			ON s.academia_id=e.academia_id AND s.treino_id=e.treino_id AND s.exercicio_id=e.exercicio_id
		WHERE e.academia_id=$1 AND e.treino_id=$2 GROUP BY e.exercicio_id,e.equipamento_id`, academia, id)
	if err != nil {
		return err
	}
	anteriores := map[int64]int64{}
	realizadas := map[int64]int{}
	for rows.Next() {
		var exercicio, equipamento int64
		var serie int
		if err = rows.Scan(&exercicio, &equipamento, &serie); err != nil {
			rows.Close()
			return err
		}
		anteriores[exercicio] = equipamento
		if serie > 0 {
			realizadas[exercicio] = serie
		}
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	if err = validarReferencias(r, tx, academia, m.Exercicios, anteriores); err != nil {
		return err
	}
	for _, e := range m.Exercicios {
		if realizadas[e.ExercicioID] > e.Series {
			return errConflito
		}
		delete(realizadas, e.ExercicioID)
	}
	if len(realizadas) > 0 {
		return errConflito
	}
	// Desloca as posições para evitar colisão durante a reordenação.
	_, err = tx.ExecContext(r.Context(), `UPDATE treino_exercicios SET posicao=posicao+1000 WHERE academia_id=$1 AND treino_id=$2`, academia, id)
	if err != nil {
		return err
	}
	for pos, e := range m.Exercicios {
		result, err := tx.ExecContext(r.Context(), `UPDATE treino_exercicios SET posicao=$4,series=$5,repeticoes=$6,peso_gramas=$7,
            descanso_segundos=$8,orientacoes=$9,equipamento_id=$10
            WHERE academia_id=$1 AND treino_id=$2 AND exercicio_id=$3`,
			academia, id, e.ExercicioID, pos, e.Series, e.Repeticoes, e.PesoGramas, e.DescansoSegundos, e.Orientacoes, e.EquipamentoID)
		if err != nil {
			return err
		}
		n, err := result.RowsAffected()
		if err != nil {
			return err
		}
		if n == 0 {
			if err = gravarExercicio(r, tx, academia, id, pos, e); err != nil {
				return err
			}
		}
	}
	// As posições ainda deslocadas representam apenas itens removidos sem séries.
	_, err = tx.ExecContext(r.Context(), `DELETE FROM treino_exercicios
		WHERE academia_id=$1 AND treino_id=$2 AND posicao>=1000`, academia, id)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(r.Context(), `UPDATE treinos SET nome=$3,tipo=$4,frequencia_semanal=$5,orientacoes=$6,atualizado_em=clock_timestamp()
        WHERE academia_id=$1 AND id=$2`, academia, id, m.Nome, m.Tipo, m.FrequenciaSemanal, m.Orientacoes)
	if err != nil {
		return err
	}
	return tx.Commit()
}
