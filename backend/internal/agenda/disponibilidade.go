package agenda

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"sort"
	"strings"
	"time"
	_ "time/tzdata"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

// ErrHorarioIndisponivel indica que a reserva não corresponde a um horário livre.
var ErrHorarioIndisponivel = errConflito

type horarioSemanal struct {
	DiaSemana        int    `json:"diaSemana"`
	InicioMinuto     int    `json:"inicioMinuto"`
	FimMinuto        int    `json:"fimMinuto"`
	DuracaoMinutos   int    `json:"duracaoMinutos"`
	IntervaloMinutos int    `json:"intervaloMinutos"`
	Local            string `json:"local"`
}

func validarHorarios(h []horarioSemanal) bool {
	if len(h) > 100 {
		return false
	}
	for i := range h {
		a := &h[i]
		a.Local = strings.TrimSpace(a.Local)
		if a.DiaSemana < 0 || a.DiaSemana > 6 || a.InicioMinuto < 0 || a.FimMinuto > 1440 ||
			a.FimMinuto <= a.InicioMinuto || a.DuracaoMinutos < 5 || a.DuracaoMinutos > a.FimMinuto-a.InicioMinuto ||
			a.IntervaloMinutos < 0 || a.IntervaloMinutos > 1440 || !textoValido(a.Local) {
			return false
		}
		for _, b := range h[:i] {
			if a.DiaSemana == b.DiaSemana && a.InicioMinuto < b.FimMinuto && b.InicioMinuto < a.FimMinuto {
				return false
			}
		}
	}
	return true
}

func registrarDisponibilidade(mux *http.ServeMux, h handlers) {
	mux.HandleFunc("GET /v1/academias/{id}/treinadores/{treinadorId}/disponibilidade", h.obterDisponibilidade)
	mux.HandleFunc("PUT /v1/academias/{id}/treinadores/{treinadorId}/disponibilidade", h.salvarDisponibilidade)
	mux.HandleFunc("GET /v1/academias/{id}/treinadores/{treinadorId}/horarios-disponiveis", h.horariosDisponiveis)
	mux.HandleFunc("GET /v1/academias/{id}/treinadores/{treinadorId}/agenda", h.agendaTreinador)
}

func autorizadoTreinador(ctx context.Context, tx *sql.Tx, academia, usuario, treinador int64, recepcao bool) error {
	var autorizado bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM papeis_do_vinculo p JOIN vinculos v
        ON v.academia_id=p.academia_id AND v.usuario_id=p.usuario_id AND v.ativo
        WHERE p.academia_id=$1 AND p.usuario_id=$2 AND (p.papel='admin' OR ($4 AND p.papel='recepcao')
        OR (p.papel='treinador' AND EXISTS (SELECT 1 FROM treinadores t WHERE t.academia_id=$1 AND t.id=$3 AND t.usuario_id=$2))))`,
		academia, usuario, treinador, recepcao).Scan(&autorizado)
	if err != nil {
		return err
	}
	if !autorizado {
		return errNegado
	}
	return nil
}

func bloquearTreinador(ctx context.Context, tx *sql.Tx, academia, treinador int64) error {
	var status string
	err := tx.QueryRowContext(ctx, `SELECT status FROM treinadores WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`, academia, treinador).Scan(&status)
	if errors.Is(err, sql.ErrNoRows) {
		return errAusente
	}
	if err != nil {
		return err
	}
	if status != "ativo" {
		return errConflito
	}
	return nil
}

func fusoAcademia(ctx context.Context, tx *sql.Tx, academia int64) (*time.Location, error) {
	var fuso string
	if err := tx.QueryRowContext(ctx, `SELECT fuso FROM academias WHERE id=$1`, academia).Scan(&fuso); err != nil {
		return nil, err
	}
	return time.LoadLocation(fuso)
}

func lerHorarios(ctx context.Context, tx *sql.Tx, academia, treinador int64) ([]horarioSemanal, error) {
	rows, err := tx.QueryContext(ctx, `SELECT dia_semana,inicio_minuto,fim_minuto,duracao_minutos,intervalo_minutos,local
        FROM disponibilidade_semanal WHERE academia_id=$1 AND treinador_id=$2 ORDER BY dia_semana,inicio_minuto`, academia, treinador)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	itens := make([]horarioSemanal, 0)
	for rows.Next() {
		var h horarioSemanal
		if err = rows.Scan(&h.DiaSemana, &h.InicioMinuto, &h.FimMinuto, &h.DuracaoMinutos, &h.IntervaloMinutos, &h.Local); err != nil {
			return nil, err
		}
		itens = append(itens, h)
	}
	return itens, rows.Err()
}

func (h handlers) obterDisponibilidade(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao", "treinador")
	if !ok {
		return
	}
	treinador, ok := idDaRota(w, r, "treinadorId")
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if responderErro(w, err) {
		return
	}
	defer tx.Rollback()
	if responderErro(w, autorizadoTreinador(r.Context(), tx, academia, usuario, treinador, true)) {
		return
	}
	var existe bool
	if responderErro(w, tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM treinadores WHERE academia_id=$1 AND id=$2)`, academia, treinador).Scan(&existe)) {
		return
	}
	if !existe {
		responderErro(w, errAusente)
		return
	}
	fuso, err := fusoAcademia(r.Context(), tx, academia)
	if responderErro(w, err) {
		return
	}
	horarios, err := lerHorarios(r.Context(), tx, academia, treinador)
	if responderErro(w, err) {
		return
	}
	web.JSON(w, 200, map[string]any{"fuso": fuso.String(), "horarios": horarios})
}

func (h handlers) salvarDisponibilidade(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "treinador")
	if !ok {
		return
	}
	treinador, ok := idDaRota(w, r, "treinadorId")
	if !ok {
		return
	}
	var entrada struct {
		Horarios []horarioSemanal `json:"horarios"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	if entrada.Horarios == nil || !validarHorarios(entrada.Horarios) {
		web.Error(w, 400, "dados_invalidos", "Horários inválidos ou sobrepostos.")
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if responderErro(w, err) {
		return
	}
	defer tx.Rollback()
	if responderErro(w, bloquearTreinador(r.Context(), tx, academia, treinador)) ||
		responderErro(w, autorizadoTreinador(r.Context(), tx, academia, usuario, treinador, false)) {
		return
	}
	_, err = tx.ExecContext(r.Context(), `DELETE FROM disponibilidade_semanal WHERE academia_id=$1 AND treinador_id=$2`, academia, treinador)
	if responderErro(w, err) {
		return
	}
	for _, a := range entrada.Horarios {
		_, err = tx.ExecContext(r.Context(), `INSERT INTO disponibilidade_semanal
            (academia_id,treinador_id,dia_semana,inicio_minuto,fim_minuto,duracao_minutos,intervalo_minutos,local)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, academia, treinador, a.DiaSemana, a.InicioMinuto, a.FimMinuto, a.DuracaoMinutos, a.IntervaloMinutos, a.Local)
		if responderErro(w, err) {
			return
		}
	}
	if responderErro(w, tx.Commit()) {
		return
	}
	w.WriteHeader(204)
}

type slot struct {
	Inicio time.Time `json:"inicio"`
	Fim    time.Time `json:"fim"`
	Local  string    `json:"local"`
}

func horarioLocal(dia time.Time, minuto int, loc *time.Location) (time.Time, bool) {
	d := time.Date(dia.Year(), dia.Month(), dia.Day(), 0, 0, 0, 0, loc).AddDate(0, 0, minuto/1440)
	h, m := (minuto%1440)/60, minuto%60
	t := time.Date(d.Year(), d.Month(), d.Day(), h, m, 0, 0, loc)
	return t, t.Year() == d.Year() && t.Month() == d.Month() && t.Day() == d.Day() && t.Hour() == h && t.Minute() == m
}

func gerarSlots(dia time.Time, loc *time.Location, horarios []horarioSemanal) []slot {
	itens := make([]slot, 0)
	for _, h := range horarios {
		if h.DiaSemana != int(dia.Weekday()) {
			continue
		}
		for m := h.InicioMinuto; m+h.DuracaoMinutos <= h.FimMinuto; m += h.DuracaoMinutos + h.IntervaloMinutos {
			inicio, okA := horarioLocal(dia, m, loc)
			fim, okB := horarioLocal(dia, m+h.DuracaoMinutos, loc)
			if okA && okB && fim.Sub(inicio) == time.Duration(h.DuracaoMinutos)*time.Minute {
				itens = append(itens, slot{inicio.UTC(), fim.UTC(), h.Local})
			}
		}
	}
	sort.Slice(itens, func(i, j int) bool { return itens[i].Inicio.Before(itens[j].Inicio) })
	return itens
}

// A transação de agendamento deve bloquear o treinador antes desta consulta.
func VerificarHorarioDisponivel(ctx context.Context, tx *sql.Tx, academia, treinador, ignorarAvaliacao int64, inicio, fim time.Time) (string, error) {
	loc, err := fusoAcademia(ctx, tx, academia)
	if err != nil {
		return "", err
	}
	horarios, err := lerHorarios(ctx, tx, academia, treinador)
	if err != nil {
		return "", err
	}
	for _, s := range gerarSlots(inicio.In(loc), loc, horarios) {
		if s.Inicio.Equal(inicio) && s.Fim.Equal(fim) && inicio.After(time.Now()) {
			var ocupado bool
			err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM agenda_faixas WHERE academia_id=$1 AND treinador_id=$2
				AND periodo && tstzrange($3,$4,'[)') AND NOT (origem='avaliacao' AND origem_id=$5))`, academia, treinador, inicio, fim, ignorarAvaliacao).Scan(&ocupado)
			if err != nil {
				return "", err
			}
			if !ocupado {
				return s.Local, nil
			}
		}
	}
	return "", errConflito
}

func (h handlers) horariosDisponiveis(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	treinador, ok := idDaRota(w, r, "treinadorId")
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if responderErro(w, err) {
		return
	}
	defer tx.Rollback()
	var ativo bool
	// A consulta distingue ausência de treinador inativo.
	err = tx.QueryRowContext(r.Context(), `SELECT status='ativo' FROM treinadores WHERE academia_id=$1 AND id=$2`, academia, treinador).Scan(&ativo)
	if errors.Is(err, sql.ErrNoRows) {
		responderErro(w, errAusente)
		return
	}
	if responderErro(w, err) {
		return
	}
	if !ativo {
		responderErro(w, errConflito)
		return
	}
	loc, err := fusoAcademia(r.Context(), tx, academia)
	if responderErro(w, err) {
		return
	}
	data := r.URL.Query()["data"]
	if len(data) != 1 {
		web.Error(w, 400, "data_invalida", "Data inválida.")
		return
	}
	dia, err := time.ParseInLocation("2006-01-02", data[0], loc)
	if err != nil || dia.Year() < 1 || dia.Format("2006-01-02") != data[0] {
		web.Error(w, 400, "data_invalida", "Data inválida.")
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	horarios, err := lerHorarios(r.Context(), tx, academia, treinador)
	if responderErro(w, err) {
		return
	}
	candidatos := gerarSlots(dia, loc, horarios)
	itens := make([]slot, 0)
	for _, s := range candidatos {
		if !s.Inicio.After(time.Now()) {
			continue
		}
		var ocupado bool
		err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM agenda_faixas WHERE academia_id=$1 AND treinador_id=$2
            AND periodo && tstzrange($3,$4,'[)'))`, academia, treinador, s.Inicio, s.Fim).Scan(&ocupado)
		if responderErro(w, err) {
			return
		}
		if !ocupado {
			itens = append(itens, s)
		}
	}
	total := len(itens)
	inicio := int64(page) * int64(size)
	if inicio >= int64(total) {
		itens = []slot{}
	} else {
		fim := inicio + int64(size)
		if fim > int64(total) {
			fim = int64(total)
		}
		itens = itens[inicio:fim]
	}
	web.JSON(w, 200, map[string]any{"fuso": loc.String(), "items": itens, "total": total})
}

type compromisso struct {
	ID     int64     `json:"id"`
	Tipo   string    `json:"tipo"`
	Inicio time.Time `json:"inicio"`
	Fim    time.Time `json:"fim"`
	Local  string    `json:"local"`
	Nome   string    `json:"nome,omitempty"`
}

func (h handlers) agendaTreinador(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "recepcao", "treinador")
	if !ok {
		return
	}
	treinador, ok := idDaRota(w, r, "treinadorId")
	if !ok {
		return
	}
	q := r.URL.Query()
	inicio, fim, valido := intervalo(q.Get("inicio"), q.Get("fim"))
	if len(q["inicio"]) != 1 || len(q["fim"]) != 1 || !valido {
		web.Error(w, 400, "intervalo_invalido", "Intervalo inválido.")
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if responderErro(w, err) {
		return
	}
	defer tx.Rollback()
	if responderErro(w, autorizadoTreinador(r.Context(), tx, academia, usuario, treinador, true)) {
		return
	}
	var existe bool
	if responderErro(w, tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM treinadores WHERE academia_id=$1 AND id=$2)`, academia, treinador).Scan(&existe)) {
		return
	}
	if !existe {
		responderErro(w, errAusente)
		return
	}
	const filtro = ` FROM agenda_faixas f WHERE academia_id=$1 AND treinador_id=$2 AND periodo && tstzrange($3,$4,'[)')`
	var total int64
	if responderErro(w, tx.QueryRowContext(r.Context(), `SELECT count(*)`+filtro, academia, treinador, inicio, fim).Scan(&total)) {
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT origem,origem_id,lower(periodo),upper(periodo),
        CASE WHEN origem='visita' THEN (SELECT local FROM wa_visitas WHERE id=f.origem_id AND academia_id=f.academia_id)
        WHEN origem='aula' THEN (SELECT local FROM aulas WHERE id=f.origem_id AND academia_id=f.academia_id)
        ELSE (SELECT local FROM avaliacoes WHERE id=f.origem_id AND academia_id=f.academia_id) END,
        CASE WHEN origem='visita' THEN 'Visita inicial' WHEN origem='aula' THEN (SELECT nome FROM aulas WHERE id=f.origem_id AND academia_id=f.academia_id) ELSE '' END`+
		filtro+` ORDER BY lower(periodo),origem,origem_id LIMIT $5 OFFSET $6`, academia, treinador, inicio, fim, size, int64(page)*int64(size))
	if responderErro(w, err) {
		return
	}
	defer rows.Close()
	itens := make([]compromisso, 0, size)
	for rows.Next() {
		var c compromisso
		if responderErro(w, rows.Scan(&c.Tipo, &c.ID, &c.Inicio, &c.Fim, &c.Local, &c.Nome)) {
			return
		}
		c.Inicio, c.Fim = c.Inicio.UTC(), c.Fim.UTC()
		itens = append(itens, c)
	}
	if responderErro(w, rows.Err()) {
		return
	}
	web.JSON(w, 200, map[string]any{"items": itens, "total": total})
}
