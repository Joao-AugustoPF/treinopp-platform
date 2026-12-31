BEGIN;

-- Recusar o retorno se houver fichas do app. Não converter dados de saúde para outro canal.
ALTER TABLE triagens_treino
    DROP CONSTRAINT triagens_treino_modo_check,
    ADD CONSTRAINT triagens_treino_modo_check CHECK (modo IN ('presencial','link','whatsapp'));

COMMIT;
