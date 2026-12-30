BEGIN;

DO $$
DECLARE
    academia_a bigint;
    academia_b bigint;
    usuario bigint;
    restricao text;
BEGIN
    INSERT INTO academias DEFAULT VALUES RETURNING id INTO academia_a;
    INSERT INTO academias DEFAULT VALUES RETURNING id INTO academia_b;
    INSERT INTO usuarios DEFAULT VALUES RETURNING id INTO usuario;

    INSERT INTO vinculos (academia_id, usuario_id) VALUES
        (academia_a, usuario), (academia_b, usuario);

    IF (SELECT count(*) FROM vinculos
        WHERE usuario_id = usuario AND ativo) <> 2 THEN
        RAISE EXCEPTION 'Os dois vínculos devem iniciar ativos';
    END IF;

    BEGIN
        INSERT INTO vinculos (academia_id, usuario_id) VALUES (academia_a, usuario);
        RAISE EXCEPTION 'Uma duplicata foi aceita';
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS restricao = CONSTRAINT_NAME;
        IF restricao <> 'vinculos_pk' THEN
            RAISE EXCEPTION 'Restrição inesperada para duplicata: %', restricao;
        END IF;
    END;

    BEGIN
        INSERT INTO vinculos (academia_id, usuario_id) VALUES (-1, usuario);
        RAISE EXCEPTION 'Uma academia inexistente foi aceita';
    EXCEPTION WHEN foreign_key_violation THEN
        GET STACKED DIAGNOSTICS restricao = CONSTRAINT_NAME;
        IF restricao <> 'vinculos_academia_fk' THEN
            RAISE EXCEPTION 'Restrição inesperada para academia: %', restricao;
        END IF;
    END;

    BEGIN
        INSERT INTO vinculos (academia_id, usuario_id) VALUES (academia_a, -1);
        RAISE EXCEPTION 'Um usuário inexistente foi aceito';
    EXCEPTION WHEN foreign_key_violation THEN
        GET STACKED DIAGNOSTICS restricao = CONSTRAINT_NAME;
        IF restricao <> 'vinculos_usuario_fk' THEN
            RAISE EXCEPTION 'Restrição inesperada para usuário: %', restricao;
        END IF;
    END;

    UPDATE vinculos SET ativo = false
        WHERE academia_id = academia_a AND usuario_id = usuario;

    IF (SELECT ativo FROM vinculos
        WHERE academia_id = academia_a AND usuario_id = usuario) IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'O vínculo da primeira academia deve estar inativo';
    END IF;
    IF (SELECT ativo FROM vinculos
        WHERE academia_id = academia_b AND usuario_id = usuario) IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'O vínculo da segunda academia deve permanecer ativo';
    END IF;
END;
$$;

ROLLBACK;
