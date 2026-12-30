BEGIN;
ALTER TABLE treinadores ADD COLUMN foto_id bigint CHECK (foto_id > 0),
    ADD CONSTRAINT treinadores_foto_arquivo FOREIGN KEY (academia_id,foto_id)
        REFERENCES arquivos_privados (academia_id,id);
CREATE INDEX treinadores_foto_arquivo_indice ON treinadores (academia_id,foto_id) WHERE foto_id IS NOT NULL;

-- Uma imagem de ficha não pode ser reaproveitada em outro contexto.
CREATE FUNCTION validar_foto_treinador() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE arquivo bigint;
BEGIN
    IF TG_TABLE_NAME = 'publicacoes_sociais' THEN
        arquivo := NEW.midia_id;
    ELSE
        arquivo := NEW.foto_id;
    END IF;
    IF arquivo IS NULL THEN RETURN NEW; END IF;
    PERFORM 1 FROM arquivos_privados WHERE academia_id=NEW.academia_id AND id=arquivo FOR UPDATE;
    IF TG_TABLE_NAME = 'treinadores' THEN
        IF EXISTS (SELECT 1 FROM alunos WHERE academia_id=NEW.academia_id AND foto_id=arquivo)
          OR EXISTS (SELECT 1 FROM perfis_sociais WHERE academia_id=NEW.academia_id AND foto_id=arquivo)
          OR EXISTS (SELECT 1 FROM publicacoes_sociais WHERE academia_id=NEW.academia_id AND midia_id=arquivo) THEN
            RAISE EXCEPTION 'Imagem já vinculada' USING ERRCODE='23514';
        END IF;
    ELSIF EXISTS (SELECT 1 FROM treinadores WHERE academia_id=NEW.academia_id AND foto_id=arquivo) THEN
        RAISE EXCEPTION 'Imagem de treinador' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER treinadores_foto_exclusiva BEFORE INSERT OR UPDATE OF foto_id ON treinadores
    FOR EACH ROW EXECUTE FUNCTION validar_foto_treinador();
CREATE TRIGGER alunos_sem_foto_treinador BEFORE INSERT OR UPDATE OF foto_id ON alunos
    FOR EACH ROW EXECUTE FUNCTION validar_foto_treinador();
CREATE TRIGGER perfis_sem_foto_treinador BEFORE INSERT OR UPDATE OF foto_id ON perfis_sociais
    FOR EACH ROW EXECUTE FUNCTION validar_foto_treinador();
CREATE TRIGGER publicacoes_sem_foto_treinador BEFORE INSERT OR UPDATE OF midia_id ON publicacoes_sociais
    FOR EACH ROW EXECUTE FUNCTION validar_foto_treinador();
COMMIT;
