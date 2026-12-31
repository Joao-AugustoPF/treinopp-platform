BEGIN;

DROP TABLE espera_aulas;
ALTER TABLE aulas DROP CONSTRAINT aulas_serie, DROP COLUMN serie_id;
DROP TABLE series_aulas;

COMMIT;
