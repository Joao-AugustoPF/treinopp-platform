BEGIN;

CREATE TABLE series_aulas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    usuario_id bigint NOT NULL,
    chave_idempotencia text NOT NULL CHECK (length(chave_idempotencia) BETWEEN 1 AND 128),
    conteudo_hash text NOT NULL,
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id, id),
    UNIQUE (academia_id, usuario_id, chave_idempotencia),
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos(academia_id, usuario_id)
);

ALTER TABLE aulas ADD COLUMN serie_id bigint,
    ADD CONSTRAINT aulas_serie FOREIGN KEY (academia_id, serie_id) REFERENCES series_aulas(academia_id, id);
CREATE INDEX aulas_serie_inicio ON aulas(academia_id, serie_id, inicio) WHERE serie_id IS NOT NULL;

CREATE TABLE espera_aulas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aula_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    status text NOT NULL DEFAULT 'aguardando' CHECK (status IN ('aguardando','promovido','saiu','cancelada')),
    reserva_id bigint,
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    encerrada_em timestamptz,
    CHECK ((status='aguardando') = (encerrada_em IS NULL)),
    CHECK ((status='promovido') = (reserva_id IS NOT NULL)),
    FOREIGN KEY (academia_id, aula_id) REFERENCES aulas(academia_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id),
    FOREIGN KEY (academia_id, reserva_id) REFERENCES reservas(academia_id, id)
);
CREATE UNIQUE INDEX espera_aulas_ativa ON espera_aulas(academia_id, aula_id, aluno_id) WHERE status='aguardando';
CREATE INDEX espera_aulas_ordem ON espera_aulas(academia_id, aula_id, id) WHERE status='aguardando';

COMMIT;
