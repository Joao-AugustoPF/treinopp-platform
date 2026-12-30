BEGIN;
ALTER TABLE academias ADD COLUMN capa_id bigint CHECK (capa_id > 0),
    ADD CONSTRAINT academias_capa_arquivo FOREIGN KEY (id,capa_id)
        REFERENCES arquivos_privados (academia_id,id);

-- Mesmo em alterações simultâneas, uma foto de ficha ou da comunidade
-- não pode virar a capa que todos os membros do espaço conseguem ver.
CREATE FUNCTION validar_exclusividade_capa() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE espaco bigint;
        arquivo bigint;
BEGIN
    IF TG_TABLE_NAME = 'academias' THEN
        espaco := NEW.id;
        arquivo := NEW.capa_id;
    ELSE
        espaco := NEW.academia_id;
        IF TG_TABLE_NAME = 'publicacoes_sociais' THEN
            arquivo := NEW.midia_id;
        ELSE
            arquivo := NEW.foto_id;
        END IF;
    END IF;
    IF arquivo IS NULL THEN RETURN NEW; END IF;
    PERFORM 1 FROM arquivos_privados WHERE academia_id=espaco AND id=arquivo FOR UPDATE;
    IF TG_TABLE_NAME = 'academias' THEN
        IF NOT EXISTS (SELECT 1 FROM arquivos_privados WHERE academia_id=espaco AND id=arquivo AND tipo LIKE 'image/%')
          OR EXISTS (SELECT 1 FROM alunos WHERE academia_id=espaco AND foto_id=arquivo)
          OR EXISTS (SELECT 1 FROM treinadores WHERE academia_id=espaco AND foto_id=arquivo)
          OR EXISTS (SELECT 1 FROM perfis_sociais WHERE academia_id=espaco AND foto_id=arquivo)
          OR EXISTS (SELECT 1 FROM publicacoes_sociais WHERE academia_id=espaco AND midia_id=arquivo) THEN
            RAISE EXCEPTION 'Imagem indisponível para a capa' USING ERRCODE='23514';
        END IF;
    ELSIF EXISTS (SELECT 1 FROM academias WHERE id=espaco AND capa_id=arquivo) THEN
        RAISE EXCEPTION 'Imagem reservada para a capa' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER academia_validar_capa BEFORE INSERT OR UPDATE OF capa_id ON academias
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_capa();
CREATE TRIGGER alunos_sem_capa BEFORE INSERT OR UPDATE OF foto_id ON alunos
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_capa();
CREATE TRIGGER treinadores_sem_capa BEFORE INSERT OR UPDATE OF foto_id ON treinadores
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_capa();
CREATE TRIGGER perfis_sem_capa BEFORE INSERT OR UPDATE OF foto_id ON perfis_sociais
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_capa();
CREATE TRIGGER publicacoes_sem_capa BEFORE INSERT OR UPDATE OF midia_id ON publicacoes_sociais
    FOR EACH ROW EXECUTE FUNCTION validar_exclusividade_capa();
COMMIT;
