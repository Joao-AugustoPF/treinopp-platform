BEGIN;
DROP FUNCTION matricula_suspensa(bigint,bigint);
DROP VIEW pausas_matricula;
DROP TABLE movimentos_matricula;
ALTER TABLE assinaturas DROP COLUMN vencimentos_ajustados;
DROP TABLE regras_matricula;
COMMIT;
