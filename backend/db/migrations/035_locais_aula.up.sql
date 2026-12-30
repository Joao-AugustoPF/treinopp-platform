BEGIN;
CREATE TABLE locais_aula (
    academia_id bigint NOT NULL REFERENCES academias(id),
    nome text NOT NULL CHECK (char_length(nome) BETWEEN 1 AND 160 AND nome=btrim(nome)),
    chave text GENERATED ALWAYS AS (lower(nome)) STORED,
    PRIMARY KEY (academia_id, chave)
);

-- Mantém o texto original nas aulas. Só o catálogo de sugestões é normalizado.
INSERT INTO locais_aula (academia_id, nome)
    SELECT academia_id, btrim(regexp_replace(local, '[[:space:]]+', ' ', 'g'))
    FROM aulas WHERE btrim(local) <> '' ORDER BY id DESC
    ON CONFLICT DO NOTHING;
CREATE FUNCTION lembrar_local_aula() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO locais_aula (academia_id, nome)
    VALUES (NEW.academia_id, btrim(regexp_replace(NEW.local, '[[:space:]]+', ' ', 'g')))
    ON CONFLICT DO NOTHING;
    RETURN NEW;
END;
$$;
CREATE TRIGGER aulas_lembrar_local AFTER INSERT OR UPDATE OF local ON aulas
    FOR EACH ROW EXECUTE FUNCTION lembrar_local_aula();
COMMIT;
