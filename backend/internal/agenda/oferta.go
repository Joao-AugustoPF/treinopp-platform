package agenda

import (
	"context"
	"database/sql"
	"time"
)

type HorarioOferecido struct {
	Inicio time.Time `json:"inicio"`
	Fim    time.Time `json:"fim"`
	Local  string    `json:"local"`
}

// Os horários são ofertas, não reservas. VerificarHorarioDisponivel volta a
// conferir a grade publicada e as ocupações na transação da confirmação.
func ProximosHorarios(ctx context.Context, tx *sql.Tx, academia, treinador int64, turno string) ([]HorarioOferecido, error) {
	loc, err := fusoAcademia(ctx, tx, academia)
	if err != nil {
		return nil, err
	}
	horarios, err := lerHorarios(ctx, tx, academia, treinador)
	if err != nil {
		return nil, err
	}
	agora := time.Now().In(loc)
	rows, err := tx.QueryContext(ctx, `SELECT lower(periodo),upper(periodo) FROM agenda_faixas WHERE academia_id=$1 AND treinador_id=$2 AND periodo && tstzrange($3,$4,'[)') ORDER BY lower(periodo)`, academia, treinador, agora, agora.AddDate(0, 0, 15))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ocupados []slot
	for rows.Next() {
		var s slot
		if err = rows.Scan(&s.Inicio, &s.Fim); err != nil {
			return nil, err
		}
		ocupados = append(ocupados, s)
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}
	var livres []HorarioOferecido
	for dia := 0; dia < 14 && len(livres) < 3; dia++ {
		for _, s := range gerarSlots(agora.AddDate(0, 0, dia), loc, horarios) {
			if !s.Inicio.After(agora) {
				continue
			}
			h := s.Inicio.In(loc).Hour()
			if turno == "manha" && h >= 12 || turno == "tarde" && (h < 12 || h >= 18) || turno == "noite" && h < 18 {
				continue
			}
			for len(ocupados) > 0 && !ocupados[0].Fim.After(s.Inicio) {
				ocupados = ocupados[1:]
			}
			if len(ocupados) > 0 && ocupados[0].Inicio.Before(s.Fim) {
				continue
			}
			livres = append(livres, HorarioOferecido{s.Inicio.In(loc), s.Fim.In(loc), s.Local})
			if len(livres) == 3 {
				break
			}
		}
	}
	return livres, nil
}
