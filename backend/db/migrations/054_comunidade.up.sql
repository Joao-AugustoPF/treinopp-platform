BEGIN;

CREATE TABLE bloqueios_sociais (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    bloqueado_id bigint NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (academia_id,usuario_id,bloqueado_id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id,bloqueado_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE,
    CHECK (usuario_id <> bloqueado_id)
);

CREATE TABLE denuncias_sociais (
    academia_id bigint NOT NULL,
    publicacao_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    revisada_em timestamptz,
    PRIMARY KEY (academia_id,publicacao_id,usuario_id),
    FOREIGN KEY (academia_id,publicacao_id) REFERENCES publicacoes_sociais(academia_id,id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE
);

-- Um bloqueio não pode impedir a administração de moderar uma publicação.
CREATE FUNCTION contato_social(unidade bigint, leitor bigint, autor bigint) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT NOT EXISTS (SELECT FROM bloqueios_sociais b WHERE b.academia_id=unidade AND (
    (b.usuario_id=leitor AND b.bloqueado_id=autor) OR
    (b.usuario_id=autor AND b.bloqueado_id=leitor AND NOT EXISTS (
      SELECT FROM papeis_do_vinculo WHERE academia_id=unidade AND usuario_id=leitor AND papel='admin'
    ))))
$$;

CREATE FUNCTION post_visivel(unidade bigint, leitor bigint, autor bigint, post_id bigint) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT contato_social(unidade,leitor,autor) AND NOT EXISTS (
    SELECT FROM denuncias_sociais WHERE academia_id=unidade AND publicacao_id=post_id AND usuario_id=leitor
  )
$$;

COMMIT;
