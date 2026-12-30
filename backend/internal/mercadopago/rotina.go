package mercadopago

import (
	"context"
	"database/sql"
	"time"
)

// ReconciliarLote percorre contratos com vendedor conectado, mesmo quando o
// webhook de uma parcela se perde. A reserva expira caso o processo caia.
func (s *Service) ReconciliarLote(ctx context.Context, db *sql.DB, limite int) (int, error) {
	if !s.disponivel() {
		return 0, nil
	}
	if limite < 1 || limite > 100 {
		return 0, errDados
	}
	var primeira error
	for n := 0; n < limite; n++ {
		var academia, recorrencia int64
		err := db.QueryRowContext(ctx, `WITH alvo AS (
    SELECT r.id FROM mp_recorrencias r JOIN mp_conexoes c
    ON c.academia_id=r.academia_id AND c.modo=r.modo AND c.vendedor_id=r.vendedor_id AND c.desconectado_em IS NULL
    WHERE r.modo=$1 AND r.despachada AND r.proxima_consulta<=clock_timestamp()
    AND (r.situacao<>'cancelada' OR EXISTS (SELECT 1 FROM mp_recorrencia_pendencias p
       WHERE p.academia_id=r.academia_id AND p.recorrencia_id=r.id))
    ORDER BY r.proxima_consulta,r.id LIMIT 1 FOR UPDATE OF r SKIP LOCKED
  ) UPDATE mp_recorrencias r SET proxima_consulta=clock_timestamp()+interval '30 minutes'
  FROM alvo WHERE r.id=alvo.id RETURNING r.academia_id,r.id`, s.config.Mode).Scan(&academia, &recorrencia)
		if err == sql.ErrNoRows {
			return n, primeira
		}
		if err != nil {
			return n, err
		}
		limiteConsulta, cancelar := context.WithTimeout(ctx, 30*time.Second)
		err = s.ReconciliarRecorrencia(limiteConsulta, db, academia, recorrencia)
		cancelar()
		if err != nil && primeira == nil {
			primeira = err
		}
	}
	return limite, primeira
}
