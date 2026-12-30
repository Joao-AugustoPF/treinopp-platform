BEGIN;

CREATE TABLE aulas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    treinador_id bigint NOT NULL,
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    inicio timestamptz NOT NULL,
    fim timestamptz NOT NULL,
    capacidade bigint NOT NULL CHECK (capacidade > 0),
    local text NOT NULL CHECK (length(btrim(local)) BETWEEN 1 AND 160),
    CHECK (inicio < fim),
    UNIQUE (academia_id, id),
    FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores(academia_id, id)
);

CREATE INDEX aulas_academia_inicio ON aulas (academia_id, inicio, id);

CREATE TABLE reservas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aula_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    solicitante_usuario_id bigint NOT NULL,
    aluno_informado boolean NOT NULL,
    chave_idempotencia text CHECK (length(chave_idempotencia) BETWEEN 1 AND 128),
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    cancelada_em timestamptz,
    UNIQUE (academia_id, id),
    FOREIGN KEY (academia_id, aula_id) REFERENCES aulas(academia_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id),
    FOREIGN KEY (academia_id, solicitante_usuario_id) REFERENCES vinculos(academia_id, usuario_id)
);

CREATE UNIQUE INDEX reservas_ativas_unicas ON reservas (academia_id, aula_id, aluno_id)
    WHERE cancelada_em IS NULL;
CREATE UNIQUE INDEX reservas_idempotencia_unica ON reservas (academia_id, solicitante_usuario_id, chave_idempotencia)
    WHERE chave_idempotencia IS NOT NULL;

CREATE TABLE presencas (
    academia_id bigint NOT NULL,
    reserva_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    registrada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (academia_id, reserva_id),
    FOREIGN KEY (academia_id, reserva_id) REFERENCES reservas(academia_id, id),
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos(academia_id, usuario_id)
);

COMMIT;
