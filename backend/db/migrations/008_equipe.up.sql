BEGIN;

CREATE TABLE convites_equipe (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    emissor_usuario_id bigint NOT NULL,
    papel text NOT NULL CHECK (papel IN ('recepcao', 'treinador')),
    treinador_id bigint,
    resumo bytea NOT NULL UNIQUE CHECK (octet_length(resumo) = 32),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    expira_em timestamptz NOT NULL,
    usado_em timestamptz,
    revogado_em timestamptz,
    CHECK ((papel = 'treinador' AND treinador_id IS NOT NULL)
        OR (papel = 'recepcao' AND treinador_id IS NULL)),
    CHECK (expira_em > criado_em),
    CHECK (usado_em IS NULL OR revogado_em IS NULL),
    FOREIGN KEY (academia_id, emissor_usuario_id) REFERENCES vinculos(academia_id, usuario_id),
    FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores(academia_id, id)
);

CREATE UNIQUE INDEX convites_equipe_treinador_pendente_unico
    ON convites_equipe (academia_id, treinador_id)
    WHERE treinador_id IS NOT NULL AND usado_em IS NULL AND revogado_em IS NULL;

COMMIT;
