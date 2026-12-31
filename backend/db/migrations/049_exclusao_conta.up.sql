BEGIN;

CREATE TABLE pedidos_exclusao_conta (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint REFERENCES usuarios(id) ON DELETE SET NULL,
    solicitado_em timestamptz NOT NULL DEFAULT now(),
    cancelado_em timestamptz,
    concluido_em timestamptz,
    CHECK (cancelado_em IS NULL OR concluido_em IS NULL)
);

CREATE UNIQUE INDEX exclusao_pendente_por_conta ON pedidos_exclusao_conta (usuario_id)
    WHERE cancelado_em IS NULL AND concluido_em IS NULL;

COMMIT;
