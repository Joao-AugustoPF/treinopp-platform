BEGIN;

ALTER TABLE aulas
    ADD COLUMN tipo text NOT NULL DEFAULT 'outro' CHECK (tipo IN ('yoga', 'funcional', 'outro')),
    ADD COLUMN status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'cancelled')),
    ADD COLUMN criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp();

-- Uma faixa por origem permite excluir sobreposições entre aulas e avaliações.
CREATE TABLE agenda_faixas (
    origem text NOT NULL CHECK (origem IN ('aula', 'avaliacao')),
    origem_id bigint NOT NULL,
    academia_id bigint NOT NULL,
    treinador_id bigint NOT NULL,
    periodo tstzrange NOT NULL CHECK (NOT isempty(periodo)),
    PRIMARY KEY (origem, origem_id),
    FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores(academia_id, id),
    EXCLUDE USING gist (academia_id WITH =, treinador_id WITH =, periodo WITH &&)
);

INSERT INTO agenda_faixas (origem, origem_id, academia_id, treinador_id, periodo)
SELECT 'aula', id, academia_id, treinador_id, tstzrange(inicio, fim, '[)') FROM aulas WHERE status <> 'cancelled'
UNION ALL
SELECT 'avaliacao', id, academia_id, treinador_id, tstzrange(inicio, fim, '[)') FROM avaliacoes WHERE cancelada_em IS NULL;

CREATE FUNCTION sincronizar_agenda_faixa() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    tipo_origem text := CASE WHEN TG_TABLE_NAME = 'aulas' THEN 'aula' ELSE 'avaliacao' END;
BEGIN
    IF TG_OP <> 'INSERT' THEN
        DELETE FROM agenda_faixas WHERE origem = tipo_origem AND origem_id = OLD.id;
    END IF;
    IF TG_OP <> 'DELETE' THEN
        IF TG_TABLE_NAME = 'aulas' THEN
            IF NEW.status <> 'cancelled' THEN
                INSERT INTO agenda_faixas VALUES (tipo_origem, NEW.id, NEW.academia_id, NEW.treinador_id, tstzrange(NEW.inicio, NEW.fim, '[)'));
            END IF;
        ELSE
            IF NEW.cancelada_em IS NULL THEN
                INSERT INTO agenda_faixas VALUES (tipo_origem, NEW.id, NEW.academia_id, NEW.treinador_id, tstzrange(NEW.inicio, NEW.fim, '[)'));
            END IF;
        END IF;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER aulas_agenda_faixa AFTER INSERT OR UPDATE OR DELETE ON aulas
    FOR EACH ROW EXECUTE FUNCTION sincronizar_agenda_faixa();
CREATE TRIGGER avaliacoes_agenda_faixa AFTER INSERT OR UPDATE OR DELETE ON avaliacoes
    FOR EACH ROW EXECUTE FUNCTION sincronizar_agenda_faixa();

COMMIT;
