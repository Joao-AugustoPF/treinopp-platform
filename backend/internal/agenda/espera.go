package agenda

import (
	"context"
	"database/sql"
	"errors"
	"net/http"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type esperaAula struct {
	ID        int64  `json:"id"`
	AlunoID   int64  `json:"alunoId"`
	NomeAluno string `json:"nomeAluno"`
	Ordem     int64  `json:"ordem"`
	Status    string `json:"status"`
}

func (h handlers) listarEspera(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	aula, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	itens, err := h.repositorio.listarEspera(r.Context(), academia, usuario, aula)
	if !responderErro(w, err) {
		web.JSON(w, 200, struct {
			Items []esperaAula `json:"items"`
			Total int          `json:"total"`
		}{itens, len(itens)})
	}
}

func (h handlers) entrarEspera(w http.ResponseWriter, r *http.Request) {
	var entrada struct {
		AlunoID *int64 `json:"alunoId"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	if entrada.AlunoID != nil && *entrada.AlunoID <= 0 {
		web.Error(w, 400, "aluno_invalido", "Aluno inválido.")
		return
	}
	var academia, usuario int64
	var ok bool
	if entrada.AlunoID == nil {
		academia, usuario, ok = acesso.Require(w, r, h.db, "aluno")
	} else {
		academia, usuario, ok = acesso.Require(w, r, h.db, "admin", "recepcao", "treinador")
	}
	if !ok {
		return
	}
	aula, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	id, repetida, err := h.repositorio.entrarEspera(r.Context(), academia, usuario, aula, entrada.AlunoID)
	if responderErro(w, err) {
		return
	}
	status := http.StatusCreated
	if repetida {
		status = http.StatusOK
	}
	web.JSON(w, status, struct {
		ID int64 `json:"id"`
	}{id})
}

func (h handlers) sairEspera(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	aula, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "esperaId")
	if !ok {
		return
	}
	if !responderErro(w, h.repositorio.sairEspera(r.Context(), academia, usuario, aula, id)) {
		w.WriteHeader(204)
	}
}

// Um membro da equipe pode agir na aula. O aluno só pode consultar e alterar a própria entrada.
func acessoEspera(ctx context.Context, tx *sql.Tx, academia, usuario, aula int64) (equipeAutorizada bool, aluno int64, err error) {
	var treinador int64
	err = tx.QueryRowContext(ctx, `SELECT treinador_id FROM aulas WHERE academia_id=$1 AND id=$2`, academia, aula).Scan(&treinador)
	if errors.Is(err, sql.ErrNoRows) {
		return false, 0, errAusente
	}
	if err != nil {
		return false, 0, err
	}
	autorizado, err := equipe(ctx, tx, academia, usuario)
	if err == nil && !autorizado {
		autorizado, err = treinadorDaAula(ctx, tx, academia, usuario, treinador)
	}
	if err != nil || autorizado {
		return autorizado, 0, err
	}
	err = tx.QueryRowContext(ctx, `SELECT a.id FROM alunos a JOIN papeis_do_vinculo p
        ON (p.academia_id,p.usuario_id)=(a.academia_id,a.usuario_id) AND p.papel='aluno'
        JOIN vinculos v ON (v.academia_id,v.usuario_id)=(p.academia_id,p.usuario_id) AND v.ativo
        WHERE a.academia_id=$1 AND a.usuario_id=$2`, academia, usuario).Scan(&aluno)
	if errors.Is(err, sql.ErrNoRows) {
		return false, 0, errNegado
	}
	return false, aluno, err
}

func (p repositorio) listarEspera(ctx context.Context, academia, usuario, aula int64) ([]esperaAula, error) {
	tx, err := p.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	equipe, aluno, err := acessoEspera(ctx, tx, academia, usuario, aula)
	if err != nil {
		return nil, err
	}
	if !equipe && aluno == 0 {
		return nil, errNegado
	}
	rows, err := tx.QueryContext(ctx, `SELECT e.id,e.aluno_id,a.nome,e.ordem,e.status FROM
        (SELECT *,row_number() OVER (ORDER BY id) AS ordem FROM espera_aulas
        WHERE academia_id=$1 AND aula_id=$2 AND status='aguardando') e
        JOIN alunos a ON (a.academia_id,a.id)=(e.academia_id,e.aluno_id)
        WHERE ($3::bigint=0 OR e.aluno_id=$3) ORDER BY e.id`, academia, aula, aluno)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	itens := []esperaAula{}
	for rows.Next() {
		var item esperaAula
		if err = rows.Scan(&item.ID, &item.AlunoID, &item.NomeAluno, &item.Ordem, &item.Status); err != nil {
			return nil, err
		}
		itens = append(itens, item)
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}
	return itens, tx.Commit()
}

func alunoElegivel(ctx context.Context, tx *sql.Tx, academia, aluno int64) (bool, error) {
	var status string
	var limite int64
	err := tx.QueryRowContext(ctx, `SELECT CASE WHEN matricula_suspensa(academia_id,id) THEN 'suspensa' ELSE status END,max_reservas FROM alunos WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`,
		academia, aluno).Scan(&status, &limite)
	if errors.Is(err, sql.ErrNoRows) {
		return false, errAusente
	}
	if err != nil || status != "ativo" {
		return false, err
	}
	if limite <= 0 {
		return true, nil
	}
	var futuras int64
	err = tx.QueryRowContext(ctx, `SELECT count(*) FROM reservas r JOIN aulas a ON (a.academia_id,a.id)=(r.academia_id,r.aula_id)
        WHERE r.academia_id=$1 AND r.aluno_id=$2 AND r.cancelada_em IS NULL AND a.status<>'cancelled'
        AND a.inicio>clock_timestamp()`, academia, aluno).Scan(&futuras)
	return futuras < limite, err
}

func (p repositorio) entrarEspera(ctx context.Context, academia, usuario, aula int64, pedido *int64) (int64, bool, error) {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, false, err
	}
	defer tx.Rollback()
	if err = bloquearAgenda(ctx, tx, academia); err != nil {
		return 0, false, err
	}
	if err = bloquearVinculo(ctx, tx, academia, usuario); err != nil {
		return 0, false, err
	}
	equipe, proprio, err := acessoEspera(ctx, tx, academia, usuario, aula)
	if err != nil {
		return 0, false, err
	}
	aluno := proprio
	if pedido != nil {
		if !equipe {
			return 0, false, errNegado
		}
		aluno = *pedido
	} else if aluno == 0 {
		// Um usuário com mais de um papel ainda pode entrar como aluno.
		err = tx.QueryRowContext(ctx, `SELECT a.id FROM alunos a JOIN papeis_do_vinculo p
            ON (p.academia_id,p.usuario_id)=(a.academia_id,a.usuario_id) AND p.papel='aluno'
            WHERE a.academia_id=$1 AND a.usuario_id=$2`, academia, usuario).Scan(&aluno)
		if errors.Is(err, sql.ErrNoRows) {
			return 0, false, errNegado
		}
		if err != nil {
			return 0, false, err
		}
	}
	a, err := bloquearAulaFutura(ctx, tx, academia, aula)
	if err != nil {
		return 0, false, err
	}
	var id int64
	err = tx.QueryRowContext(ctx, `SELECT id FROM espera_aulas WHERE academia_id=$1 AND aula_id=$2 AND aluno_id=$3 AND status='aguardando'`,
		academia, aula, aluno).Scan(&id)
	if err == nil {
		return id, true, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return 0, false, err
	}
	elegivel, err := alunoElegivel(ctx, tx, academia, aluno)
	if err != nil {
		return 0, false, err
	}
	if !elegivel {
		return 0, false, errConflito
	}
	var ocupadas int64
	var jaReservou bool
	err = tx.QueryRowContext(ctx, `SELECT count(*),coalesce(bool_or(aluno_id=$3),false) FROM reservas
        WHERE academia_id=$1 AND aula_id=$2 AND cancelada_em IS NULL`, academia, aula, aluno).Scan(&ocupadas, &jaReservou)
	if err != nil {
		return 0, false, err
	}
	if jaReservou || ocupadas < a.capacidade {
		return 0, false, errConflito
	}
	err = tx.QueryRowContext(ctx, `INSERT INTO espera_aulas(academia_id,aula_id,aluno_id) VALUES ($1,$2,$3) RETURNING id`,
		academia, aula, aluno).Scan(&id)
	if err != nil {
		return 0, false, err
	}
	return id, false, tx.Commit()
}

func (p repositorio) sairEspera(ctx context.Context, academia, usuario, aula, id int64) error {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = bloquearAgenda(ctx, tx, academia); err != nil {
		return err
	}
	if err = bloquearVinculo(ctx, tx, academia, usuario); err != nil {
		return err
	}
	equipe, aluno, err := acessoEspera(ctx, tx, academia, usuario, aula)
	if err != nil {
		return err
	}
	var titular int64
	var status string
	err = tx.QueryRowContext(ctx, `SELECT aluno_id,status FROM espera_aulas WHERE academia_id=$1 AND aula_id=$2 AND id=$3 FOR UPDATE`,
		academia, aula, id).Scan(&titular, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return errAusente
	}
	if err != nil {
		return err
	}
	if !equipe && aluno != titular {
		return errNegado
	}
	if status == "saiu" || status == "cancelada" {
		return tx.Commit()
	}
	if status != "aguardando" {
		return errConflito
	}
	if _, err = tx.ExecContext(ctx, `UPDATE espera_aulas SET status='saiu',encerrada_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id); err != nil {
		return err
	}
	return tx.Commit()
}

// A aula e a fila são serializadas pelo bloqueio da agenda. A elegibilidade é reavaliada na promoção.
func promoverEspera(ctx context.Context, tx *sql.Tx, academia, aula, usuario int64) error {
	var capacidade, ocupadas int64
	var disponivel bool
	err := tx.QueryRowContext(ctx, `SELECT capacidade,status<>'cancelled' AND inicio>clock_timestamp(),
        (SELECT count(*) FROM reservas r WHERE r.academia_id=a.academia_id AND r.aula_id=a.id AND r.cancelada_em IS NULL)
        FROM aulas a WHERE academia_id=$1 AND id=$2`, academia, aula).Scan(&capacidade, &disponivel, &ocupadas)
	if err != nil {
		return err
	}
	if !disponivel || ocupadas >= capacidade {
		return nil
	}
	rows, err := tx.QueryContext(ctx, `SELECT id,aluno_id FROM espera_aulas WHERE academia_id=$1 AND aula_id=$2
        AND status='aguardando' ORDER BY id`, academia, aula)
	if err != nil {
		return err
	}
	type candidato struct{ id, aluno int64 }
	candidatos := []candidato{}
	for rows.Next() {
		var c candidato
		if err = rows.Scan(&c.id, &c.aluno); err != nil {
			rows.Close()
			return err
		}
		candidatos = append(candidatos, c)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	for _, c := range candidatos {
		if ocupadas >= capacidade {
			break
		}
		elegivel, err := alunoElegivel(ctx, tx, academia, c.aluno)
		if err != nil {
			return err
		}
		if !elegivel {
			continue
		}
		var reserva int64
		err = tx.QueryRowContext(ctx, `INSERT INTO reservas(academia_id,aula_id,aluno_id,solicitante_usuario_id,aluno_informado)
            VALUES ($1,$2,$3,$4,true) ON CONFLICT DO NOTHING RETURNING id`, academia, aula, c.aluno, usuario).Scan(&reserva)
		if errors.Is(err, sql.ErrNoRows) {
			continue
		}
		if err != nil {
			return err
		}
		if _, err = tx.ExecContext(ctx, `UPDATE espera_aulas SET status='promovido',reserva_id=$3,encerrada_em=clock_timestamp()
            WHERE academia_id=$1 AND id=$2`, academia, c.id, reserva); err != nil {
			return err
		}
		ocupadas++
	}
	return nil
}
