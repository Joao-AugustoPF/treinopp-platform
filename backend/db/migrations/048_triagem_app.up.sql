BEGIN;

ALTER TABLE triagens_treino
    DROP CONSTRAINT triagens_treino_modo_check,
    ADD CONSTRAINT triagens_treino_modo_check CHECK (modo IN ('presencial','link','whatsapp','app'));

COMMIT;
