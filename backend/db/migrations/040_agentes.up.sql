BEGIN;
CREATE TABLE ia_agentes (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    id uuid NOT NULL,
    versao integer NOT NULL DEFAULT 1 CHECK(versao > 0),
    perfil jsonb NOT NULL CHECK(jsonb_typeof(perfil)='object'),
    PRIMARY KEY (academia_id,usuario_id,id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE
);
CREATE TABLE ia_tarefas (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    id uuid NOT NULL,
    estado text NOT NULL CHECK (estado IN ('pendente','fila','gerando','revisar','concluida','falha','arquivada')),
    versao integer NOT NULL DEFAULT 1 CHECK(versao > 0),
    trabalho jsonb NOT NULL CHECK (jsonb_typeof(trabalho)='object'),
    atualizada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (academia_id,usuario_id,id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE
);
CREATE INDEX ia_tarefas_fila ON ia_tarefas (atualizada_em) WHERE estado IN ('fila','gerando');
CREATE INDEX ia_tarefas_quadro ON ia_tarefas (academia_id,usuario_id,atualizada_em DESC) WHERE estado<>'arquivada';
COMMIT;
