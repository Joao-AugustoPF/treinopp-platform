package agenda

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

func registrarCentral(mux *http.ServeMux, h handlers) {
	mux.HandleFunc("POST /v1/academias/{id}/aulas/series", h.criarSerie)
	mux.HandleFunc("GET /v1/academias/{id}/aulas/{aulaId}/serie", h.obterSerie)
	mux.HandleFunc("DELETE /v1/academias/{id}/series-aulas/{serieId}/proximas", h.cancelarSerie)
	mux.HandleFunc("GET /v1/academias/{id}/aulas/{aulaId}/espera", h.listarEspera)
	mux.HandleFunc("POST /v1/academias/{id}/aulas/{aulaId}/espera", h.entrarEspera)
	mux.HandleFunc("DELETE /v1/academias/{id}/aulas/{aulaId}/espera/{esperaId}", h.sairEspera)
}

type novaSerie struct {
	Aula       aulaEntrada `json:"aula"`
	Quantidade int         `json:"quantidade"`
}

type serieCriada struct {
	ID    int64   `json:"id"`
	Aulas []int64 `json:"aulas"`
}

func (h handlers) criarSerie(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	var entrada novaSerie
	if !web.Decode(w, r, &entrada) {
		return
	}
	chave, valida := chaveIdempotencia(r)
	if !valida || chave == "" || entrada.Quantidade < 1 || entrada.Quantidade > 52 || !entrada.Aula.validar() {
		web.Error(w, 400, "serie_invalida", "Informe uma aula, quantidade de 1 a 52 e chave de idempotência válida.")
		return
	}
	serie, repetida, err := h.repositorio.criarSerie(r.Context(), academia, usuario, entrada, chave)
	if responderErro(w, err) {
		return
	}
	status := http.StatusCreated
	if repetida {
		status = http.StatusOK
	}
	web.JSON(w, status, serie)
}

func semanasLocais(t time.Time, semanas int, fuso *time.Location) (time.Time, bool) {
	if semanas == 0 {
		return t.UTC(), true
	}
	local := t.In(fuso)
	data := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, time.UTC).AddDate(0, 0, 7*semanas)
	resultado := time.Date(data.Year(), data.Month(), data.Day(), local.Hour(), local.Minute(), local.Second(), local.Nanosecond(), fuso)
	// Horários locais inexistentes na mudança de fuso não podem ser deslocados silenciosamente.
	ok := resultado.Year() == data.Year() && resultado.Month() == data.Month() && resultado.Day() == data.Day() &&
		resultado.Hour() == local.Hour() && resultado.Minute() == local.Minute() && resultado.Second() == local.Second()
	return resultado.UTC(), ok
}

func (p repositorio) criarSerie(ctx context.Context, academia, usuario int64, entrada novaSerie, chave string) (serieCriada, bool, error) {
	var saida serieCriada
	normalizada := entrada
	normalizada.Aula.Inicio = entrada.Aula.inicio.UTC().Format(time.RFC3339Nano)
	normalizada.Aula.Fim = entrada.Aula.fim.UTC().Format(time.RFC3339Nano)
	dados, err := json.Marshal(normalizada)
	if err != nil {
		return saida, false, err
	}
	soma := sha256.Sum256(dados)
	hash := hex.EncodeToString(soma[:])
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return saida, false, err
	}
	defer tx.Rollback()
	if err = bloquearAgenda(ctx, tx, academia); err != nil {
		return saida, false, err
	}
	if err = bloquearVinculo(ctx, tx, academia, usuario); err != nil {
		return saida, false, err
	}
	autorizado, err := equipe(ctx, tx, academia, usuario)
	if err != nil {
		return saida, false, err
	}
	if !autorizado {
		return saida, false, errNegado
	}
	var anterior string
	err = tx.QueryRowContext(ctx, `SELECT id,conteudo_hash FROM series_aulas WHERE academia_id=$1 AND usuario_id=$2 AND chave_idempotencia=$3`,
		academia, usuario, chave).Scan(&saida.ID, &anterior)
	if err == nil {
		if anterior != hash {
			return saida, true, errConflito
		}
		rows, err := tx.QueryContext(ctx, `SELECT id FROM aulas WHERE academia_id=$1 AND serie_id=$2 ORDER BY id`, academia, saida.ID)
		if err != nil {
			return saida, true, err
		}
		defer rows.Close()
		saida.Aulas = []int64{}
		for rows.Next() {
			var id int64
			if err = rows.Scan(&id); err != nil {
				return saida, true, err
			}
			saida.Aulas = append(saida.Aulas, id)
		}
		return saida, true, rows.Err()
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return saida, false, err
	}
	if err = treinadorAtivo(ctx, tx, academia, entrada.Aula.TreinadorID); err != nil {
		return saida, false, err
	}
	fuso, err := fusoAcademia(ctx, tx, academia)
	if err != nil {
		return saida, false, err
	}
	agora, err := agoraBanco(ctx, tx)
	if err != nil {
		return saida, false, err
	}
	if !agora.Before(entrada.Aula.inicio) {
		return saida, false, errConflito
	}
	err = tx.QueryRowContext(ctx, `INSERT INTO series_aulas(academia_id,usuario_id,chave_idempotencia,conteudo_hash)
        VALUES ($1,$2,$3,$4) RETURNING id`, academia, usuario, chave, hash).Scan(&saida.ID)
	if err != nil {
		return saida, false, err
	}
	for i := 0; i < entrada.Quantidade; i++ {
		inicio, okInicio := semanasLocais(entrada.Aula.inicio, i, fuso)
		fim, okFim := semanasLocais(entrada.Aula.fim, i, fuso)
		if !okInicio || !okFim || !inicio.Before(fim) {
			return saida, false, errConflito
		}
		var id int64
		err = tx.QueryRowContext(ctx, `INSERT INTO aulas(academia_id,treinador_id,nome,inicio,fim,capacidade,local,tipo,status,serie_id)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, academia, entrada.Aula.TreinadorID, entrada.Aula.Nome,
			inicio, fim, entrada.Aula.Capacidade, entrada.Aula.Local, *entrada.Aula.Tipo, *entrada.Aula.Status, saida.ID).Scan(&id)
		if err != nil {
			return saida, false, err
		}
		saida.Aulas = append(saida.Aulas, id)
	}
	return saida, false, tx.Commit()
}

func (h handlers) cancelarSerie(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	id, ok := idDaRota(w, r, "serieId")
	if !ok {
		return
	}
	if !responderErro(w, h.repositorio.cancelarSerie(r.Context(), academia, usuario, id)) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (p repositorio) cancelarSerie(ctx context.Context, academia, usuario, id int64) error {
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
	autorizado, err := equipe(ctx, tx, academia, usuario)
	if err != nil {
		return err
	}
	if !autorizado {
		return errNegado
	}
	var existe bool
	if err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM series_aulas WHERE academia_id=$1 AND id=$2)`, academia, id).Scan(&existe); err != nil {
		return err
	}
	if !existe {
		return errAusente
	}
	agora, err := agoraBanco(ctx, tx)
	if err != nil {
		return err
	}
	// Preserva aulas iniciadas, presenças e o vínculo da série.
	if _, err = tx.ExecContext(ctx, `UPDATE reservas r SET cancelada_em=clock_timestamp(),cancelada_por_aula=true
        FROM aulas a WHERE r.academia_id=$1 AND a.academia_id=r.academia_id AND a.id=r.aula_id
        AND a.serie_id=$2 AND a.inicio>$3 AND a.status<>'cancelled' AND r.cancelada_em IS NULL
        AND NOT EXISTS(SELECT 1 FROM presencas p WHERE p.academia_id=r.academia_id AND p.reserva_id=r.id)`, academia, id, agora); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE espera_aulas e SET status='cancelada',encerrada_em=clock_timestamp()
        FROM aulas a WHERE e.academia_id=$1 AND a.academia_id=e.academia_id AND a.id=e.aula_id
        AND a.serie_id=$2 AND a.inicio>$3 AND e.status='aguardando'`, academia, id, agora); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE aulas SET status='cancelled',atualizado_em=clock_timestamp()
        WHERE academia_id=$1 AND serie_id=$2 AND inicio>$3 AND status<>'cancelled'`, academia, id, agora); err != nil {
		return err
	}
	return tx.Commit()
}

func (h handlers) obterSerie(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	aula, ok := idDaRota(w, r, "aulaId")
	if !ok {
		return
	}
	var id int64
	err := h.db.QueryRowContext(r.Context(), `SELECT serie_id FROM aulas WHERE academia_id=$1 AND id=$2 AND serie_id IS NOT NULL`, academia, aula).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		err = errAusente
	}
	if responderErro(w, err) {
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT id FROM aulas WHERE academia_id=$1 AND serie_id=$2 ORDER BY id`, academia, id)
	if responderErro(w, err) {
		return
	}
	defer rows.Close()
	serie := serieCriada{ID: id, Aulas: []int64{}}
	for rows.Next() {
		var aulaID int64
		if responderErro(w, rows.Scan(&aulaID)) {
			return
		}
		serie.Aulas = append(serie.Aulas, aulaID)
	}
	if !responderErro(w, rows.Err()) {
		web.JSON(w, 200, serie)
	}
}
