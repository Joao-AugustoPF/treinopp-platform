BEGIN;
ALTER TABLE mp_recorrencias ADD COLUMN proxima_consulta timestamptz NOT NULL DEFAULT now();
CREATE INDEX mp_recorrencias_consulta ON mp_recorrencias (modo, proxima_consulta, id) WHERE despachada;
COMMIT;
