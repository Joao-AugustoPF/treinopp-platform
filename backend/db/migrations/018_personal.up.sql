BEGIN;

ALTER TABLE academias
    ADD COLUMN tipo text NOT NULL DEFAULT 'academia' CHECK (tipo IN ('academia','personal')),
    ADD COLUMN titular_treinador_id bigint,
    ADD CONSTRAINT academias_titular_fk FOREIGN KEY (id,titular_treinador_id)
        REFERENCES treinadores(academia_id,id),
    ADD CONSTRAINT academias_titular_tipo CHECK (tipo='personal' OR titular_treinador_id IS NULL);

CREATE FUNCTION impedir_troca_tipo_espaco() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.tipo IS DISTINCT FROM OLD.tipo THEN
        RAISE EXCEPTION 'tipo do espaço imutável' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER academias_tipo_imutavel BEFORE UPDATE OF tipo ON academias
    FOR EACH ROW EXECUTE FUNCTION impedir_troca_tipo_espaco();

COMMIT;
