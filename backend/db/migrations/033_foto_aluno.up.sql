BEGIN;
ALTER TABLE alunos ADD COLUMN foto_id bigint CHECK (foto_id > 0),
    ADD CONSTRAINT alunos_foto_arquivo FOREIGN KEY (academia_id,foto_id)
        REFERENCES arquivos_privados (academia_id,id);
CREATE INDEX alunos_foto_arquivo_indice ON alunos (academia_id,foto_id) WHERE foto_id IS NOT NULL;
-- Serializa referências concorrentes à mesma mídia, inclusive em gravações sociais.
CREATE FUNCTION validar_exclusividade_foto_aluno() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE arquivo bigint;
BEGIN
    IF TG_TABLE_NAME = 'publicacoes_sociais' THEN
        arquivo := NEW.midia_id;
    ELSE
        arquivo := NEW.foto_id;
    END IF;
    IF arquivo IS NULL THEN RETURN NEW; END IF;
    PERFORM 1 FROM arquivos_privados WHERE academia_id=NEW.academia_id AND id=arquivo FOR UPDATE;
    IF TG_TABLE_NAME = 'alunos' THEN
        IF EXISTS (SELECT 1 FROM perfis_sociais WHERE academia_id=NEW.academia_id AND foto_id=arquivo)
          OR EXISTS (SELECT 1 FROM publicacoes_sociais WHERE academia_id=NEW.academia_id AND midia_id=arquivo) THEN
            RAISE EXCEPTION 'Foto possui vínculo social' USING ERRCODE='23514';
        END IF;
    ELSE
        IF EXISTS (SELECT 1 FROM alunos WHERE academia_id=NEW.academia_id AND foto_id=arquivo) THEN
            RAISE EXCEPTION 'Arquivo pertence à ficha de aluno' USING ERRCODE='23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER alunos_foto_exclusiva BEFORE INSERT OR UPDATE OF foto_id ON alunos
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_foto_aluno();
CREATE TRIGGER perfis_foto_exclusiva BEFORE INSERT OR UPDATE OF foto_id ON perfis_sociais
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_foto_aluno();
CREATE TRIGGER publicacoes_midia_exclusiva BEFORE INSERT OR UPDATE OF midia_id ON publicacoes_sociais
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_foto_aluno();
COMMIT;
