BEGIN;
DROP VIEW triagem_canais;
DROP TABLE triagens_treino;
ALTER TABLE modelos_treino DROP COLUMN individual;
COMMIT;
