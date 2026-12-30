BEGIN;
DROP VIEW eventos_avisos;
DROP TABLE entregas_avisos;
DROP TABLE dispositivos_avisos;
DROP TABLE avisos;
DROP TABLE comunicados;
ALTER TABLE reservas DROP CONSTRAINT reservas_cancelamento_aula, DROP COLUMN cancelada_por_aula;
COMMIT;
