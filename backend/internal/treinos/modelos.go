package treinos

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

// A prescrição guarda os valores escolhidos e os dados do catálogo naquele momento.
type exercicioSnapshot struct {
	prescricao
	Nome      string `json:"nome"`
	Descricao string `json:"descricao"`
	MoveKit   any    `json:"movekit,omitempty"`
	VideoID   *int64 `json:"videoId,omitempty"`
}

func (a *api) criarModelo(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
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
	id, err := a.salvarModelo(r, academia, 0, m)
	if err != nil {
		responderErro(w, err)
		return
	}
	criado(w, id)
}

func (a *api) editarModelo(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "modeloId")
	if !ok {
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
	if _, err := a.salvarModelo(r, academia, id, m); err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

// Os bloqueios impedem arquivamento entre a validação e a gravação.
func validarReferencias(r *http.Request, tx *sql.Tx, academia int64, itens []prescricao, anteriores map[int64]int64) error {
	for _, e := range itens {
		var arquivado bool
		err := tx.QueryRowContext(r.Context(), `SELECT arquivado_em IS NOT NULL FROM exercicios WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, e.ExercicioID).Scan(&arquivado)
		if err != nil {
			return err
		}
		if _, existe := anteriores[e.ExercicioID]; arquivado && !existe {
			return errConflito
		}
		if e.EquipamentoID != nil {
			err = tx.QueryRowContext(r.Context(), `SELECT arquivado_em IS NOT NULL FROM equipamentos_treino WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, *e.EquipamentoID).Scan(&arquivado)
			if err != nil {
				return err
			}
			if arquivado && anteriores[e.ExercicioID] != *e.EquipamentoID {
				return errConflito
			}
		}
	}
	return nil
}

func (a *api) salvarModelo(r *http.Request, academia, id int64, m modelo) (int64, error) {
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	if id == 0 {
		err = tx.QueryRowContext(r.Context(), `INSERT INTO modelos_treino(academia_id,nome,tipo,frequencia_semanal,orientacoes)
            VALUES ($1,$2,$3,$4,$5) RETURNING id`, academia, m.Nome, m.Tipo, m.FrequenciaSemanal, m.Orientacoes).Scan(&id)
	} else {
		var arquivado bool
		err = tx.QueryRowContext(r.Context(), `SELECT arquivado_em IS NOT NULL FROM modelos_treino WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&arquivado)
		if err == nil && arquivado {
			return 0, errConflito
		}
		if err == nil {
			_, err = tx.ExecContext(r.Context(), `UPDATE modelos_treino SET nome=$3,tipo=$4,frequencia_semanal=$5,orientacoes=$6,atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id, m.Nome, m.Tipo, m.FrequenciaSemanal, m.Orientacoes)
		}
		if err == nil {
			_, err = tx.ExecContext(r.Context(), `DELETE FROM modelos_treino_exercicios WHERE academia_id=$1 AND modelo_id=$2`, academia, id)
		}
	}
	if err != nil {
		return 0, err
	}
	if err = validarReferencias(r, tx, academia, m.Exercicios, nil); err != nil {
		return 0, err
	}
	for pos, e := range m.Exercicios {
		_, err = tx.ExecContext(r.Context(), `INSERT INTO modelos_treino_exercicios
            (academia_id,modelo_id,exercicio_id,posicao,series,repeticoes,peso_gramas,descanso_segundos,orientacoes,equipamento_id)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, academia, id, e.ExercicioID, pos, e.Series, e.Repeticoes, e.PesoGramas, e.DescansoSegundos, e.Orientacoes, e.EquipamentoID)
		if err != nil {
			return 0, err
		}
	}
	if err = tx.Commit(); err != nil {
		return 0, err
	}
	return id, nil
}

type resumoModelo struct {
	ID                int64      `json:"id"`
	Nome              string     `json:"nome"`
	Tipo              string     `json:"tipo"`
	FrequenciaSemanal int        `json:"frequenciaSemanal"`
	Orientacoes       string     `json:"orientacoes"`
	ArquivadoEm       *time.Time `json:"arquivadoEm,omitempty"`
	CriadoEm          time.Time  `json:"criadoEm"`
	AtualizadoEm      time.Time  `json:"atualizadoEm"`
}

func (a *api) listarModelos(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	var total int64
	err := a.db.QueryRowContext(r.Context(), `SELECT count(*) FROM modelos_treino WHERE academia_id=$1 AND arquivado_em IS NULL`, academia).Scan(&total)
	if err != nil {
		responderErro(w, err)
		return
	}
	rows, err := a.db.QueryContext(r.Context(), `SELECT id,nome,tipo,frequencia_semanal,orientacoes,arquivado_em,criado_em,atualizado_em
        FROM modelos_treino WHERE academia_id=$1 AND arquivado_em IS NULL ORDER BY id DESC LIMIT $2 OFFSET $3`, academia, size, int64(page)*int64(size))
	if err != nil {
		responderErro(w, err)
		return
	}
	defer rows.Close()
	itens := make([]resumoModelo, 0, size)
	for rows.Next() {
		var m resumoModelo
		if err = rows.Scan(&m.ID, &m.Nome, &m.Tipo, &m.FrequenciaSemanal, &m.Orientacoes, &m.ArquivadoEm, &m.CriadoEm, &m.AtualizadoEm); err != nil {
			responderErro(w, err)
			return
		}
		itens = append(itens, m)
	}
	if err = rows.Err(); err != nil {
		responderErro(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": itens, "total": total})
}

func (a *api) detalharModelo(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "modeloId")
	if !ok {
		return
	}
	tx, err := a.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	var m resumoModelo
	err = tx.QueryRowContext(r.Context(), `SELECT id,nome,tipo,frequencia_semanal,orientacoes,arquivado_em,criado_em,atualizado_em FROM modelos_treino WHERE academia_id=$1 AND id=$2`, academia, id).
		Scan(&m.ID, &m.Nome, &m.Tipo, &m.FrequenciaSemanal, &m.Orientacoes, &m.ArquivadoEm, &m.CriadoEm, &m.AtualizadoEm)
	if err != nil {
		responderErro(w, err)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT m.exercicio_id,e.nome,COALESCE(e.descricao,''),m.series,m.repeticoes,m.peso_gramas,
        m.descanso_segundos,m.orientacoes,m.equipamento_id,c.ficha,e.video_id
        FROM modelos_treino_exercicios m JOIN exercicios e ON e.academia_id=m.academia_id AND e.id=m.exercicio_id
        LEFT JOIN catalogo_movekit c ON c.id=e.movekit_id WHERE m.academia_id=$1 AND m.modelo_id=$2 ORDER BY m.posicao`, academia, id)
	if err != nil {
		responderErro(w, err)
		return
	}
	defer rows.Close()
	itens := make([]exercicioSnapshot, 0)
	for rows.Next() {
		var e exercicioSnapshot
		var ficha []byte
		if err = rows.Scan(&e.ExercicioID, &e.Nome, &e.Descricao, &e.Series, &e.Repeticoes, &e.PesoGramas, &e.DescansoSegundos, &e.Orientacoes, &e.EquipamentoID, &ficha, &e.VideoID); err != nil {
			responderErro(w, err)
			return
		}
		if len(ficha) > 0 {
			e.MoveKit = json.RawMessage(ficha)
		}
		itens = append(itens, e)
	}
	if err = rows.Err(); err != nil {
		responderErro(w, err)
		return
	}
	web.JSON(w, 200, struct {
		resumoModelo
		Exercicios []exercicioSnapshot `json:"exercicios"`
	}{m, itens})
}

func (a *api) arquivarModelo(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "modeloId")
	if !ok {
		return
	}
	var achado int64
	err := a.db.QueryRowContext(r.Context(), `UPDATE modelos_treino SET arquivado_em=COALESCE(arquivado_em,clock_timestamp()),atualizado_em=clock_timestamp()
        WHERE academia_id=$1 AND id=$2 RETURNING id`, academia, id).Scan(&achado)
	if err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}
