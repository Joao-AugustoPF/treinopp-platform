BEGIN;
ALTER TABLE treinadores ADD COLUMN foto_agenda_id bigint,
    ADD CONSTRAINT foto_agenda_do_treinador CHECK (
        foto_agenda_id IS NULL OR (foto_id IS NOT NULL AND foto_agenda_id = foto_id)
    );
COMMIT;
