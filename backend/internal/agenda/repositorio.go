package agenda

import (
	"context"
	"database/sql"
	"errors"
	"time"
)

var (
	errAusente  = errors.New("recurso ausente")
	errConflito = errors.New("conflito de agenda")
	errNegado   = errors.New("acesso negado")
)

type repositorio struct{ db *sql.DB }

type aula struct {
	ID           int64     `json:"id"`
	Nome         string    `json:"nome"`
	Tipo         string    `json:"tipo"`
	Status       string    `json:"status"`
	TreinadorID  int64     `json:"treinadorId"`
	Inicio       time.Time `json:"inicio"`
	Fim          time.Time `json:"fim"`
	Capacidade   int64     `json:"capacidade"`
	Local        string    `json:"local"`
	Vagas        int64     `json:"vagas"`
	CriadoEm     time.Time `json:"criadoEm"`
	AtualizadoEm time.Time `json:"atualizadoEm"`
}

type reserva struct {
	ID        int64  `json:"id"`
	AlunoID   int64  `json:"alunoId"`
	NomeAluno string `json:"nomeAluno"`
	Cancelada bool   `json:"cancelada"`
	Presenca  bool   `json:"presenca"`
}

// Serializa reservas, filas e alterações de capacidade na mesma academia.
func bloquearAgenda(ctx context.Context, tx *sql.Tx, academia int64) error {
	_, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('agenda:' || $1::bigint::text, 0))`, academia)
	return err
}

func bloquearVinculo(ctx context.Context, tx *sql.Tx, academia, usuario int64) error {
	var ativo bool
	err := tx.QueryRowContext(ctx, `SELECT ativo FROM vinculos WHERE academia_id=$1 AND usuario_id=$2 FOR SHARE`, academia, usuario).Scan(&ativo)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && !ativo) {
		return errNegado
	}
	return err
}

func (p repositorio) criarAula(ctx context.Context, academia, usuario int64, entrada aulaEntrada) (int64, error) {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	if err = bloquearAgenda(ctx, tx, academia); err != nil {
		return 0, err
	}
	if err = bloquearVinculo(ctx, tx, academia, usuario); err != nil {
		return 0, err
	}
	ok, err := equipe(ctx, tx, academia, usuario)
	if err != nil {
		return 0, err
	}
	if !ok {
		return 0, errNegado
	}
	if err := treinadorAtivo(ctx, tx, academia, entrada.TreinadorID); err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO aulas (academia_id, treinador_id, nome, inicio, fim, capacidade, local, tipo, status)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
		academia, entrada.TreinadorID, entrada.Nome, entrada.inicio, entrada.fim, entrada.Capacidade, entrada.Local, *entrada.Tipo, *entrada.Status).Scan(&id)
	if err != nil {
		return 0, err
	}
	return id, tx.Commit()
}

func treinadorAtivo(ctx context.Context, tx *sql.Tx, academia, treinador int64) error {
	var status string
	err := tx.QueryRowContext(ctx, `SELECT status FROM treinadores WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`, academia, treinador).Scan(&status)
	if errors.Is(err, sql.ErrNoRows) {
		return errAusente
	}
	if err == nil && status != "ativo" {
		return errConflito
	}
	return err
}

func bloquearTreinadoresDaAlteracao(ctx context.Context, tx *sql.Tx, academia, anterior, novo int64) error {
	rows, err := tx.QueryContext(ctx, `SELECT id, status FROM treinadores
		WHERE academia_id=$1 AND id IN ($2,$3) ORDER BY id FOR NO KEY UPDATE`, academia, anterior, novo)
	if err != nil {
		return err
	}
	defer rows.Close()
	encontrado := false
	for rows.Next() {
		var id int64
		var status string
		if err := rows.Scan(&id, &status); err != nil {
			return err
		}
		if id == novo {
			encontrado = true
			if status != "ativo" {
				return errConflito
			}
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	if !encontrado {
		return errAusente
	}
	return nil
}

const statusAulaSQL = `CASE WHEN a.status='cancelled' THEN 'cancelled'
	WHEN a.fim <= CURRENT_TIMESTAMP THEN 'completed'
	WHEN a.inicio <= CURRENT_TIMESTAMP THEN 'in_progress' ELSE a.status END`

const selecionarAulaSQL = `SELECT a.id, a.nome, a.tipo, ` + statusAulaSQL + `,
	a.treinador_id, a.inicio, a.fim, a.capacidade, a.local,
	CASE WHEN a.status='cancelled' THEN 0 ELSE a.capacidade -
	(SELECT count(*) FROM reservas r WHERE r.academia_id=a.academia_id AND r.aula_id=a.id AND r.cancelada_em IS NULL) END,
	a.criado_em, a.atualizado_em `

type scanner interface{ Scan(...any) error }

func lerAula(row scanner) (aula, error) {
	var a aula
	err := row.Scan(&a.ID, &a.Nome, &a.Tipo, &a.Status, &a.TreinadorID, &a.Inicio, &a.Fim,
		&a.Capacidade, &a.Local, &a.Vagas, &a.CriadoEm, &a.AtualizadoEm)
	a.Inicio, a.Fim = a.Inicio.UTC(), a.Fim.UTC()
	a.CriadoEm, a.AtualizadoEm = a.CriadoEm.UTC(), a.AtualizadoEm.UTC()
	return a, err
}

type filtrosAula struct {
	inicio, fim     time.Time
	q, tipo, status string
	treinador       int64
	proximas        bool
}

func (p repositorio) listarAulas(ctx context.Context, academia int64, f filtrosAula, page, size int) ([]aula, int64, error) {
	itens := make([]aula, 0, size)
	tx, err := p.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	filtro := ` FROM aulas a WHERE a.academia_id=$1 AND a.inicio < $3 AND a.fim > $2
		AND strpos(lower(a.nome),lower($4)) > 0 AND ($5='' OR a.tipo=$5)
		AND ($6='' OR (` + statusAulaSQL + `)=$6) AND ($7::bigint=0 OR a.treinador_id=$7)`
	if f.proximas {
		filtro += ` AND a.inicio >= $2 AND a.inicio > CURRENT_TIMESTAMP AND a.status IN ('scheduled','confirmed')`
	}
	args := []any{academia, f.inicio, f.fim, f.q, f.tipo, f.status, f.treinador}
	var total int64
	if err = tx.QueryRowContext(ctx, `SELECT count(*)`+filtro, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := tx.QueryContext(ctx, selecionarAulaSQL+filtro+` ORDER BY a.inicio, a.id LIMIT $8 OFFSET $9`,
		append(args, size, int64(page)*int64(size))...)
	if err != nil {
		return nil, 0, err
	}
	for rows.Next() {
		item, err := lerAula(rows)
		if err != nil {
			rows.Close()
			return nil, 0, err
		}
		itens = append(itens, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, 0, err
	}
	return itens, total, tx.Commit()
}

type aulaBloqueada struct {
	inicio      time.Time
	capacidade  int64
	treinadorID int64
	status      string
}

func bloquearAula(ctx context.Context, tx *sql.Tx, academia, id int64) (aulaBloqueada, error) {
	var a aulaBloqueada
	err := tx.QueryRowContext(ctx, `SELECT inicio, capacidade, treinador_id, status FROM aulas WHERE academia_id=$1 AND id=$2 FOR UPDATE`,
		academia, id).Scan(&a.inicio, &a.capacidade, &a.treinadorID, &a.status)
	if errors.Is(err, sql.ErrNoRows) {
		err = errAusente
	}
	return a, err
}

func (p repositorio) obterAula(ctx context.Context, academia, id int64) (aula, error) {
	a, err := lerAula(p.db.QueryRowContext(ctx, selecionarAulaSQL+` FROM aulas a WHERE a.academia_id=$1 AND a.id=$2`, academia, id))
	if errors.Is(err, sql.ErrNoRows) {
		err = errAusente
	}
	return a, err
}

func bloquearAulaFutura(ctx context.Context, tx *sql.Tx, academia, id int64) (aulaBloqueada, error) {
	a, err := bloquearAula(ctx, tx, academia, id)
	if err != nil {
		return a, err
	}
	agora, err := agoraBanco(ctx, tx)
	if err == nil && (a.status == "cancelled" || !agora.Before(a.inicio)) {
		err = errConflito
	}
	return a, err
}

func presencaNaAula(ctx context.Context, tx *sql.Tx, academia, id int64) (bool, error) {
	var presente bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM presencas p
		JOIN reservas r ON r.academia_id=p.academia_id AND r.id=p.reserva_id
		WHERE r.academia_id=$1 AND r.aula_id=$2)`, academia, id).Scan(&presente)
	return presente, err
}

func (p repositorio) alterarAula(ctx context.Context, academia, usuario, id int64, entrada aulaEntrada) error {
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
	ok, err := equipe(ctx, tx, academia, usuario)
	if err != nil {
		return err
	}
	if !ok {
		return errNegado
	}
	a, err := bloquearAulaFutura(ctx, tx, academia, id)
	if err != nil {
		return err
	}
	agora, err := agoraBanco(ctx, tx)
	if err != nil {
		return err
	}
	if !agora.Before(entrada.inicio) {
		return errConflito
	}
	presente, err := presencaNaAula(ctx, tx, academia, id)
	if err != nil {
		return err
	}
	if presente {
		return errConflito
	}
	var ocupadas int64
	if err = tx.QueryRowContext(ctx, `SELECT count(*) FROM reservas WHERE academia_id=$1 AND aula_id=$2 AND cancelada_em IS NULL`, academia, id).Scan(&ocupadas); err != nil {
		return err
	}
	if entrada.Capacidade < ocupadas {
		return errConflito
	}
	if err = bloquearTreinadoresDaAlteracao(ctx, tx, academia, a.treinadorID, entrada.TreinadorID); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `UPDATE aulas SET nome=$3, treinador_id=$4, inicio=$5, fim=$6, capacidade=$7,
		local=$8, tipo=$9, status=$10, atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`,
		academia, id, entrada.Nome, entrada.TreinadorID, entrada.inicio, entrada.fim, entrada.Capacidade,
		entrada.Local, *entrada.Tipo, *entrada.Status)
	if err != nil {
		return err
	}
	if entrada.Capacidade > a.capacidade {
		if err = promoverEspera(ctx, tx, academia, id, usuario); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (p repositorio) cancelarAula(ctx context.Context, academia, usuario, id int64) error {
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
	ok, err := equipe(ctx, tx, academia, usuario)
	if err != nil {
		return err
	}
	if !ok {
		return errNegado
	}
	a, err := bloquearAula(ctx, tx, academia, id)
	if err != nil {
		return err
	}
	if a.status == "cancelled" {
		return tx.Commit()
	}
	agora, err := agoraBanco(ctx, tx)
	if err != nil {
		return err
	}
	if !agora.Before(a.inicio) {
		return errConflito
	}
	// Presenças registradas permanecem no histórico.
	_, err = tx.ExecContext(ctx, `UPDATE reservas r SET cancelada_em=clock_timestamp(), cancelada_por_aula=true
		WHERE r.academia_id=$1 AND r.aula_id=$2 AND r.cancelada_em IS NULL
		AND NOT EXISTS (SELECT 1 FROM presencas p WHERE p.academia_id=r.academia_id AND p.reserva_id=r.id)`, academia, id)
	if err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE espera_aulas SET status='cancelada', encerrada_em=clock_timestamp()
        WHERE academia_id=$1 AND aula_id=$2 AND status='aguardando'`, academia, id); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `UPDATE aulas SET status='cancelled', atualizado_em=clock_timestamp()
		WHERE academia_id=$1 AND id=$2`, academia, id)
	if err != nil {
		return err
	}
	return tx.Commit()
}

func agoraBanco(ctx context.Context, tx *sql.Tx) (time.Time, error) {
	var agora time.Time
	err := tx.QueryRowContext(ctx, `SELECT clock_timestamp()`).Scan(&agora)
	return agora, err
}

type parametrosReserva struct {
	aula, aluno int64
	informado   bool
}

func repetirReserva(id int64, salva, pedida parametrosReserva) (int64, bool, error) {
	if salva != pedida {
		return 0, true, errConflito
	}
	return id, true, nil
}

func reservaAnterior(ctx context.Context, tx *sql.Tx, academia, usuario, aulaID, aluno int64, informado bool, chave string) (int64, bool, error) {
	if chave == "" {
		return 0, false, nil
	}
	var id int64
	var salva parametrosReserva
	err := tx.QueryRowContext(ctx, `SELECT id, aula_id, aluno_id, aluno_informado FROM reservas
		WHERE academia_id=$1 AND solicitante_usuario_id=$2 AND chave_idempotencia=$3`, academia, usuario, chave).
		Scan(&id, &salva.aula, &salva.aluno, &salva.informado)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, err
	}
	return repetirReserva(id, salva, parametrosReserva{aula: aulaID, aluno: aluno, informado: informado})
}

func (p repositorio) reservar(ctx context.Context, academia, usuario, aulaID int64, alunoPedido *int64, chave string) (int64, bool, error) {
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
	informado := alunoPedido != nil
	var aluno int64
	if informado {
		aluno = *alunoPedido
	} else {
		err = tx.QueryRowContext(ctx, `SELECT id FROM alunos WHERE academia_id=$1 AND usuario_id=$2`, academia, usuario).Scan(&aluno)
		if errors.Is(err, sql.ErrNoRows) {
			return 0, false, errNegado
		}
	}
	if err != nil {
		return 0, false, err
	}
	if id, existe, err := reservaAnterior(ctx, tx, academia, usuario, aulaID, aluno, informado, chave); existe || err != nil {
		return id, existe, err
	}
	// O aluno é bloqueado antes da aula para serializar reservas em aulas diferentes.
	var status string
	var limite int64
	err = tx.QueryRowContext(ctx, `SELECT CASE WHEN matricula_suspensa(academia_id,id) THEN 'suspensa' ELSE status END, max_reservas FROM alunos
		WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`, academia, aluno).Scan(&status, &limite)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, false, errAusente
	}
	if err != nil {
		return 0, false, err
	}
	a, err := bloquearAula(ctx, tx, academia, aulaID)
	if err != nil {
		return 0, false, err
	}
	// Outra requisição pode ter terminado enquanto aguardávamos a aula.
	if id, existe, err := reservaAnterior(ctx, tx, academia, usuario, aulaID, aluno, informado, chave); existe || err != nil {
		return id, existe, err
	}
	agora, err := agoraBanco(ctx, tx)
	if err != nil {
		return 0, false, err
	}
	if status != "ativo" || a.status == "cancelled" || !agora.Before(a.inicio) {
		return 0, false, errConflito
	}
	if err = promoverEspera(ctx, tx, academia, aulaID, usuario); err != nil {
		return 0, false, err
	}
	if limite > 0 {
		var futuras int64
		err = tx.QueryRowContext(ctx, `SELECT count(*) FROM reservas r
			JOIN aulas a ON a.academia_id=r.academia_id AND a.id=r.aula_id
			WHERE r.academia_id=$1 AND r.aluno_id=$2 AND r.cancelada_em IS NULL
			AND a.status <> 'cancelled' AND a.inicio > $3`, academia, aluno, agora).Scan(&futuras)
		if err != nil {
			return 0, false, err
		}
		if futuras >= limite {
			return 0, false, errConflito
		}
	}
	var ocupadas int64
	err = tx.QueryRowContext(ctx, `SELECT count(*) FROM reservas WHERE academia_id=$1 AND aula_id=$2 AND cancelada_em IS NULL`,
		academia, aulaID).Scan(&ocupadas)
	if err != nil {
		return 0, false, err
	}
	if ocupadas >= a.capacidade {
		if err = tx.Commit(); err != nil {
			return 0, false, err
		}
		return 0, false, errConflito
	}
	var chaveSQL any
	if chave != "" {
		chaveSQL = chave
	}
	var id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO reservas (academia_id, aula_id, aluno_id, solicitante_usuario_id, aluno_informado, chave_idempotencia)
		VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING RETURNING id`,
		academia, aulaID, aluno, usuario, informado, chaveSQL).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		if id, existe, err := reservaAnterior(ctx, tx, academia, usuario, aulaID, aluno, informado, chave); existe || err != nil {
			return id, existe, err
		}
		return 0, false, errConflito
	}
	if err != nil {
		return 0, false, err
	}
	return id, false, tx.Commit()
}

func equipe(ctx context.Context, tx *sql.Tx, academia, usuario int64) (bool, error) {
	var autorizado bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM papeis_do_vinculo
		WHERE academia_id=$1 AND usuario_id=$2 AND papel IN ('admin','recepcao'))`, academia, usuario).Scan(&autorizado)
	return autorizado, err
}

func treinadorDaAula(ctx context.Context, tx *sql.Tx, academia, usuario, treinador int64) (bool, error) {
	var autorizado bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM treinadores t JOIN papeis_do_vinculo p
		ON p.academia_id=t.academia_id AND p.usuario_id=t.usuario_id AND p.papel='treinador'
		WHERE t.academia_id=$1 AND t.usuario_id=$2 AND t.id=$3)`, academia, usuario, treinador).Scan(&autorizado)
	return autorizado, err
}

func (p repositorio) listarReservas(ctx context.Context, academia, usuario, aulaID int64, page, size int) ([]reserva, int64, error) {
	itens := make([]reserva, 0, size)
	tx, err := p.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	var treinador int64
	err = tx.QueryRowContext(ctx, `SELECT treinador_id FROM aulas WHERE academia_id=$1 AND id=$2`, academia, aulaID).Scan(&treinador)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, 0, errAusente
	}
	if err != nil {
		return nil, 0, err
	}
	ok, err := equipe(ctx, tx, academia, usuario)
	if err == nil && !ok {
		ok, err = treinadorDaAula(ctx, tx, academia, usuario, treinador)
	}
	if err != nil {
		return nil, 0, err
	}
	if !ok {
		return nil, 0, errNegado
	}
	var total int64
	if err = tx.QueryRowContext(ctx, `SELECT count(*) FROM reservas WHERE academia_id=$1 AND aula_id=$2`, academia, aulaID).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := tx.QueryContext(ctx, `SELECT r.id, r.aluno_id, al.nome, r.cancelada_em IS NOT NULL, p.reserva_id IS NOT NULL
		FROM reservas r JOIN alunos al ON al.academia_id=r.academia_id AND al.id=r.aluno_id
		LEFT JOIN presencas p ON p.academia_id=r.academia_id AND p.reserva_id=r.id
		WHERE r.academia_id=$1 AND r.aula_id=$2 ORDER BY r.id LIMIT $3 OFFSET $4`, academia, aulaID, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	for rows.Next() {
		var item reserva
		if err = rows.Scan(&item.ID, &item.AlunoID, &item.NomeAluno, &item.Cancelada, &item.Presenca); err != nil {
			rows.Close()
			return nil, 0, err
		}
		itens = append(itens, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, 0, err
	}
	return itens, total, tx.Commit()
}

type reservaBloqueada struct {
	aulaID, alunoID int64
	cancelada       bool
	aula            aulaBloqueada
}

func bloquearReserva(ctx context.Context, tx *sql.Tx, academia, id int64) (reservaBloqueada, error) {
	var r reservaBloqueada
	err := tx.QueryRowContext(ctx, `SELECT aula_id FROM reservas WHERE academia_id=$1 AND id=$2`, academia, id).Scan(&r.aulaID)
	if errors.Is(err, sql.ErrNoRows) {
		return r, errAusente
	}
	if err != nil {
		return r, err
	}
	r.aula, err = bloquearAula(ctx, tx, academia, r.aulaID)
	if err != nil {
		return r, err
	}
	err = tx.QueryRowContext(ctx, `SELECT aluno_id, cancelada_em IS NOT NULL FROM reservas
		WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&r.alunoID, &r.cancelada)
	if errors.Is(err, sql.ErrNoRows) {
		err = errAusente
	}
	return r, err
}

func alunoTitular(ctx context.Context, tx *sql.Tx, academia, usuario, aluno int64) (bool, error) {
	var autorizado bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM alunos a JOIN papeis_do_vinculo p
		ON p.academia_id=a.academia_id AND p.usuario_id=a.usuario_id AND p.papel='aluno'
		WHERE a.academia_id=$1 AND a.usuario_id=$2 AND a.id=$3)`, academia, usuario, aluno).Scan(&autorizado)
	return autorizado, err
}

func (p repositorio) cancelar(ctx context.Context, academia, usuario, id int64) error {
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
	r, err := bloquearReserva(ctx, tx, academia, id)
	if err != nil {
		return err
	}
	ok, err := equipe(ctx, tx, academia, usuario)
	if err == nil && !ok {
		ok, err = alunoTitular(ctx, tx, academia, usuario, r.alunoID)
	}
	if err != nil {
		return err
	}
	if !ok {
		return errNegado
	}
	if r.cancelada {
		return tx.Commit()
	}
	var presente bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM presencas WHERE academia_id=$1 AND reserva_id=$2)`, academia, id).Scan(&presente)
	if err != nil {
		return err
	}
	agora, err := agoraBanco(ctx, tx)
	if err != nil {
		return err
	}
	if presente || !agora.Before(r.aula.inicio) {
		return errConflito
	}
	if _, err = tx.ExecContext(ctx, `UPDATE reservas SET cancelada_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id); err != nil {
		return err
	}
	if r.aula.status != "cancelled" {
		if err = promoverEspera(ctx, tx, academia, r.aulaID, usuario); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (p repositorio) confirmarPresenca(ctx context.Context, academia, usuario, id int64) error {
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
	r, err := bloquearReserva(ctx, tx, academia, id)
	if err != nil {
		return err
	}
	ok, err := equipe(ctx, tx, academia, usuario)
	if err == nil && !ok {
		ok, err = treinadorDaAula(ctx, tx, academia, usuario, r.aula.treinadorID)
	}
	if err != nil {
		return err
	}
	if !ok {
		return errNegado
	}
	if r.cancelada || r.aula.status == "cancelled" {
		return errConflito
	}
	var suspensa bool
	if err = tx.QueryRowContext(ctx, `SELECT matricula_suspensa($1,$2)`, academia, r.alunoID).Scan(&suspensa); err != nil {
		return err
	}
	if suspensa {
		return errConflito
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO presencas (academia_id, reserva_id, usuario_id)
		VALUES ($1, $2, $3) ON CONFLICT (academia_id, reserva_id) DO NOTHING`, academia, id, usuario)
	if err != nil {
		return err
	}
	return tx.Commit()
}
