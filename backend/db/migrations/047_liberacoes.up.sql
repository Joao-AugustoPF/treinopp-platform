BEGIN;

CREATE TABLE liberacoes_espacos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL REFERENCES usuarios (id),
    tipo text NOT NULL CHECK (tipo IN ('academia', 'personal')),
    liberada_em timestamptz NOT NULL DEFAULT now(),
    revogada_em timestamptz,
    academia_id bigint UNIQUE REFERENCES academias (id),
    CHECK (academia_id IS NULL OR revogada_em IS NULL)
);

CREATE UNIQUE INDEX liberacao_pendente_por_tipo ON liberacoes_espacos (usuario_id, tipo)
    WHERE academia_id IS NULL AND revogada_em IS NULL;

COMMIT;
