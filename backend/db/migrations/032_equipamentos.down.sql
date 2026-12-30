BEGIN;
ALTER TABLE equipamentos_treino DROP COLUMN imagem, DROP COLUMN tipo;
COMMIT;
