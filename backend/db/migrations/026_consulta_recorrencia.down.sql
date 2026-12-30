BEGIN;
DROP INDEX mp_recorrencias_consulta;
ALTER TABLE mp_recorrencias DROP COLUMN proxima_consulta;
COMMIT;
