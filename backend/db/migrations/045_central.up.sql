BEGIN;

CREATE TABLE redes_gestao (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    gestor_id bigint NOT NULL,
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 80),
    FOREIGN KEY (academia_id, gestor_id) REFERENCES vinculos(academia_id, usuario_id)
);
CREATE UNIQUE INDEX redes_gestao_nome ON redes_gestao(academia_id, gestor_id, lower(nome));
CREATE TABLE unidades_rede (
    rede_id bigint NOT NULL REFERENCES redes_gestao(id) ON DELETE CASCADE,
    academia_id bigint NOT NULL REFERENCES academias(id),
    PRIMARY KEY (rede_id, academia_id)
);

CREATE TABLE auditoria_equipe (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    usuario_id bigint NOT NULL REFERENCES usuarios(id),
    papel text NOT NULL CHECK (papel IN ('admin','treinador','recepcao')),
    metodo text NOT NULL CHECK (metodo IN ('POST','PUT','PATCH','DELETE')),
    rota text NOT NULL,
    recurso_id bigint CHECK (recurso_id > 0),
    registrada_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX auditoria_equipe_data ON auditoria_equipe(academia_id, registrada_em DESC, id DESC);
CREATE INDEX treinos_central ON treinos(academia_id, aluno_id, criado_em DESC, id DESC) WHERE concluido_em IS NULL;

COMMIT;
