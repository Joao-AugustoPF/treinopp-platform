BEGIN;
DROP VIEW equipamentos_classificados;
ALTER TABLE equipamentos_treino DROP COLUMN modelo;
DROP TABLE nomes_catalogo_equipamentos;
DROP TABLE equipamentos_movekit;
DROP TABLE catalogo_equipamentos;
COMMIT;
