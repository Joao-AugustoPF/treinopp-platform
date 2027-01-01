package treinos

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/agenda"
	"treinopp/backend/internal/web"
)

type avaliacaoEntrada struct {
	TreinadorID int64  `json:"treinadorId"`
	AlunoID     int64  `json:"alunoId,omitempty"`
	Inicio      string `json:"inicio"`
	Fim         string `json:"fim"`
	Local       string `json:"local,omitempty"`
}

var formatoInstante = regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$`)

func lerInstante(valor string) (time.Time, bool) {
	if !formatoInstante.MatchString(valor) {
		return time.Time{}, false
	}
	instante, err := time.Parse(time.RFC3339, valor)
	if err != nil {
		return time.Time{}, false
	}
	instante = instante.UTC().Truncate(time.Microsecond)
	return instante, instante.Year() >= 1 && instante.Year() <= 9999
}

func (e *avaliacaoEntrada) validar() (time.Time, time.Time, bool) {
	e.Local = strings.TrimSpace(e.Local)
	inicio, a := lerInstante(e.Inicio)
	fim, b := lerInstante(e.Fim)
	return inicio, fim, e.TreinadorID > 0 && e.AlunoID > 0 && textoValido(e.Local, 160) && a && b && fim.After(inicio)
}

func (a *api) autorizarTreinador(r *http.Request, academia, usuario, treinador int64) error {
	var permitido bool
	err := a.db.QueryRowContext(r.Context(), `SELECT EXISTS (
        SELECT 1 FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel IN ('admin','recepcao')
        UNION ALL SELECT 1 FROM treinadores t JOIN papeis_do_vinculo p
        ON p.academia_id=t.academia_id AND p.usuario_id=t.usuario_id
        WHERE t.academia_id=$1 AND t.usuario_id=$2 AND t.id=$3 AND p.papel='treinador')`,
		academia, usuario, treinador).Scan(&permitido)
	if err != nil {
		return err
	}
	if !permitido {
		return errNegado
	}
	return nil
}

func (a *api) criarAvaliacao(w http.ResponseWriter, r *http.Request) {
	if acesso.UserID(r) == 0 {
		web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
		return
	}
	var pedido struct {
		TreinadorID int64  `json:"treinadorId"`
		AlunoID     *int64 `json:"alunoId,omitempty"`
		Inicio      string `json:"inicio"`
		Fim         string `json:"fim"`
		Local       string `json:"local,omitempty"`
	}
	if !web.Decode(w, r, &pedido) {
		return
	}
	if pedido.AlunoID != nil && *pedido.AlunoID <= 0 {
		responderErro(w, errDados)
		return
	}
	entrada := avaliacaoEntrada{TreinadorID: pedido.TreinadorID, Inicio: pedido.Inicio, Fim: pedido.Fim, Local: pedido.Local}
	proprio := pedido.AlunoID == nil
	if !proprio {
		entrada.AlunoID = *pedido.AlunoID
	}
	var academia, usuario int64
	var ok bool
	if proprio {
		academia, usuario, ok = a.membro(w, r, "aluno")
	} else {
		academia, usuario, ok = a.membro(w, r, "admin", "recepcao", "treinador")
	}
	if !ok {
		return
	}
	if proprio {
		err := a.db.QueryRowContext(r.Context(), `SELECT id FROM alunos WHERE academia_id=$1 AND usuario_id=$2 AND status='ativo'`, academia, usuario).Scan(&entrada.AlunoID)
		if errors.Is(err, sql.ErrNoRows) {
			responderErro(w, errNegado)
			return
		}
		if err != nil {
			responderErro(w, err)
			return
		}
	}
	inicio, fim, ok := entrada.validar()
	if !ok && proprio && entrada.Local == "" {
		// O local é fornecido pela disponibilidade do treinador.
		entrada.Local = "Disponibilidade"
		inicio, fim, ok = entrada.validar()
	}
	if !ok {
		responderErro(w, errDados)
		return
	}
	if !proprio {
		if err := a.autorizarTreinador(r, academia, usuario, entrada.TreinadorID); err != nil {
			responderErro(w, err)
			return
		}
	}
	id, err := a.agendarAvaliacao(r, academia, entrada, inicio, fim, proprio)
	if err != nil {
		responderErro(w, err)
		return
	}
	criado(w, id)
}

func (a *api) agendarAvaliacao(r *http.Request, academia int64, entrada avaliacaoEntrada, inicio, fim time.Time, proprio bool) (int64, error) {
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	if err = BloquearAlunoAvaliacao(r.Context(), tx, academia, entrada.AlunoID, 0, inicio, proprio); err != nil {
		return 0, err
	}
	var status string
	err = tx.QueryRowContext(r.Context(), `SELECT status FROM treinadores WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`, academia, entrada.TreinadorID).Scan(&status)
	if err != nil {
		return 0, err
	}
	if status != "ativo" {
		return 0, errConflito
	}
	if proprio {
		local, e := agenda.VerificarHorarioDisponivel(r.Context(), tx, academia, entrada.TreinadorID, 0, inicio, fim)
		if errors.Is(e, agenda.ErrHorarioIndisponivel) {
			return 0, errConflito
		}
		if e != nil {
			return 0, e
		}
		entrada.Local = local
	}
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO avaliacoes(academia_id,treinador_id,aluno_id,inicio,fim,local)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, academia, entrada.TreinadorID, entrada.AlunoID, inicio, fim, entrada.Local).Scan(&id)
	if err != nil {
		return 0, err
	}
	if err = tx.Commit(); err != nil {
		return 0, err
	}
	return id, nil
}

// O limite de avaliações futuras é independente do limite de reservas de aulas.
func BloquearAlunoAvaliacao(ctx context.Context, tx *sql.Tx, academia, aluno, ignorar int64, inicio time.Time, peloAluno bool) error {
	var status string
	var ativo bool
	var limite int64
	err := tx.QueryRowContext(ctx, `SELECT a.status,COALESCE(v.ativo,true),a.max_reservas FROM alunos a
		LEFT JOIN vinculos v ON v.academia_id=a.academia_id AND v.usuario_id=a.usuario_id
		WHERE a.academia_id=$1 AND a.id=$2 FOR NO KEY UPDATE OF a`, academia, aluno).Scan(&status, &ativo, &limite)
	if err != nil {
		return err
	}
	if status != "ativo" || !ativo {
		return errConflito
	}
	if peloAluno {
		var liberado bool
		if err = tx.QueryRowContext(ctx, `SELECT acesso_atividades($1,$2)='liberado'`, academia, aluno).Scan(&liberado); err != nil {
			return err
		}
		if !liberado {
			return errConflito
		}
	}
	if limite == 0 || !inicio.After(time.Now()) {
		return nil
	}
	var futuras int64
	err = tx.QueryRowContext(ctx, `SELECT count(*) FROM avaliacoes WHERE academia_id=$1 AND aluno_id=$2
		AND id<>$3 AND cancelada_em IS NULL AND inicio>now()`, academia, aluno, ignorar).Scan(&futuras)
	if err != nil {
		return err
	}
	if futuras >= limite {
		return errConflito
	}
	return nil
}

func (a *api) reagendarAvaliacao(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := a.membro(w, r)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "avaliacaoId")
	if !ok {
		return
	}
	var pedido struct {
		Inicio string `json:"inicio"`
		Fim    string `json:"fim"`
	}
	if !web.Decode(w, r, &pedido) {
		return
	}
	inicio, aOK := lerInstante(pedido.Inicio)
	fim, bOK := lerInstante(pedido.Fim)
	if !aOK || !bOK || !inicio.Before(fim) || !inicio.After(time.Now()) {
		responderErro(w, errDados)
		return
	}
	var aluno, treinador int64
	var titular bool
	err := a.db.QueryRowContext(r.Context(), `SELECT a.aluno_id,a.treinador_id,COALESCE(al.usuario_id=$3,false)
		FROM avaliacoes a JOIN alunos al ON al.academia_id=a.academia_id AND al.id=a.aluno_id
		WHERE a.academia_id=$1 AND a.id=$2`, academia, id, usuario).Scan(&aluno, &treinador, &titular)
	if err == nil && !titular {
		err = a.autorizarTreinador(r, academia, usuario, treinador)
	}
	if err != nil {
		responderErro(w, err)
		return
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	if err = BloquearAlunoAvaliacao(r.Context(), tx, academia, aluno, id, inicio, titular); err != nil {
		responderErro(w, err)
		return
	}
	var status string
	err = tx.QueryRowContext(r.Context(), `SELECT status FROM treinadores WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`, academia, treinador).Scan(&status)
	if err != nil {
		responderErro(w, err)
		return
	}
	if status != "ativo" {
		responderErro(w, errConflito)
		return
	}
	var cancelada bool
	var local string
	var anterior time.Time
	err = tx.QueryRowContext(r.Context(), `SELECT cancelada_em IS NOT NULL,local,inicio FROM avaliacoes
		WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&cancelada, &local, &anterior)
	if err != nil {
		responderErro(w, err)
		return
	}
	if cancelada || !anterior.After(time.Now()) {
		responderErro(w, errConflito)
		return
	}
	// Nos horários publicados, a equipe e o aluno devem ver a mesma sala.
	// A equipe também pode reagendar fora da grade, mantendo o local acordado.
	destino, err := agenda.VerificarHorarioDisponivel(r.Context(), tx, academia, treinador, id, inicio, fim)
	switch {
	case err == nil:
		local = destino
	case !errors.Is(err, agenda.ErrHorarioIndisponivel):
		responderErro(w, err)
		return
	case titular:
		responderErro(w, errConflito)
		return
	}
	_, err = tx.ExecContext(r.Context(), `UPDATE avaliacoes SET inicio=$3,fim=$4,local=$5 WHERE academia_id=$1 AND id=$2`, academia, id, inicio, fim, local)
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

func (a *api) cancelarAvaliacao(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := a.membro(w, r)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "avaliacaoId")
	if !ok {
		return
	}
	var treinador, aluno int64
	err := a.db.QueryRowContext(r.Context(), `SELECT treinador_id,aluno_id FROM avaliacoes WHERE academia_id=$1 AND id=$2`, academia, id).Scan(&treinador, &aluno)
	if err != nil {
		responderErro(w, err)
		return
	}
	var titular bool
	err = a.db.QueryRowContext(r.Context(), `SELECT COALESCE(usuario_id=$3,false) FROM alunos WHERE academia_id=$1 AND id=$2`, academia, aluno, usuario).Scan(&titular)
	if err == nil && !titular {
		err = a.autorizarTreinador(r, academia, usuario, treinador)
	}
	if err != nil {
		responderErro(w, err)
		return
	}
	_, err = a.db.ExecContext(r.Context(), `UPDATE avaliacoes SET cancelada_em=COALESCE(cancelada_em,clock_timestamp()) WHERE academia_id=$1 AND id=$2`, academia, id)
	if err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

func (a *api) listarAvaliacoes(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := a.membro(w, r)
	if !ok {
		return
	}
	aluno, ok := idRota(w, r, "alunoId")
	if !ok {
		return
	}
	if err := a.autorizarAluno(r, academia, usuario, aluno, true); err != nil {
		responderErro(w, err)
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	treinadorID, ok := web.OptionalID(w, r, "treinadorId")
	if !ok {
		return
	}
	tx, err := a.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	const filtro = ` FROM avaliacoes WHERE academia_id=$1 AND aluno_id=$2 AND ($3::bigint=0 OR treinador_id=$3)`
	var total int64
	err = tx.QueryRowContext(r.Context(), `SELECT count(*)`+filtro, academia, aluno, treinadorID).Scan(&total)
	if err != nil {
		responderErro(w, err)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT id,treinador_id,inicio,fim,local,cancelada_em`+filtro+
		` ORDER BY inicio,id LIMIT $4 OFFSET $5`, academia, aluno, treinadorID, size, int64(page)*int64(size))
	if err != nil {
		responderErro(w, err)
		return
	}
	defer rows.Close()
	itens := make([]map[string]any, 0, size)
	for rows.Next() {
		var id, treinador int64
		var inicio, fim time.Time
		var local string
		var cancelada *time.Time
		if err = rows.Scan(&id, &treinador, &inicio, &fim, &local, &cancelada); err != nil {
			responderErro(w, err)
			return
		}
		item := map[string]any{"id": id, "treinadorId": treinador, "inicio": inicio.UTC(), "fim": fim.UTC(), "local": local}
		if cancelada != nil {
			item["canceladaEm"] = cancelada.UTC()
		}
		itens = append(itens, item)
	}
	if err = rows.Err(); err != nil {
		responderErro(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		responderErro(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": itens, "total": total})
}
