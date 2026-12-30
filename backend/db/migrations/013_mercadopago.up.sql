BEGIN;

CREATE TABLE mp_conexoes (
    academia_id bigint NOT NULL REFERENCES academias(id),
    vendedor_id text NOT NULL CHECK (vendedor_id ~ '^[0-9]+$'),
    modo text NOT NULL CHECK (modo IN ('sandbox','live')),
    access_enc bytea,
    refresh_enc bytea,
    expira_em timestamptz,
    conectado_em timestamptz NOT NULL DEFAULT now(),
    desconectado_em timestamptz,
    PRIMARY KEY (academia_id, modo),
    UNIQUE (modo, vendedor_id),
    CHECK ((desconectado_em IS NULL AND access_enc IS NOT NULL AND refresh_enc IS NOT NULL AND expira_em IS NOT NULL)
        OR (desconectado_em IS NOT NULL AND access_enc IS NULL AND refresh_enc IS NULL AND expira_em IS NULL))
);

CREATE TABLE mp_estados (
    hash bytea PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    modo text NOT NULL CHECK (modo IN ('sandbox','live')),
    usuario_id bigint NOT NULL,
    verificador_enc bytea NOT NULL,
    expira_em timestamptz NOT NULL,
    usado_em timestamptz,
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos(academia_id, usuario_id)
);
CREATE INDEX mp_estados_expiracao ON mp_estados(expira_em);

CREATE TABLE mp_checkouts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    mensalidade_id bigint NOT NULL,
    referencia text NOT NULL UNIQUE,
    vendedor_id text NOT NULL,
    modo text NOT NULL CHECK (modo IN ('sandbox','live')),
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    expira_em timestamptz NOT NULL,
    preferencia_id text,
    url text,
    criado_em timestamptz NOT NULL DEFAULT now(),
    UNIQUE (academia_id, id),
    UNIQUE (modo, preferencia_id),
    FOREIGN KEY (academia_id, mensalidade_id) REFERENCES mensalidades(academia_id, id),
    CHECK ((preferencia_id IS NULL AND url IS NULL) OR (preferencia_id IS NOT NULL AND url IS NOT NULL))
);
CREATE INDEX mp_checkouts_mensalidade ON mp_checkouts(academia_id, mensalidade_id, id DESC);

CREATE TABLE mp_terminais (
    academia_id bigint NOT NULL,
    checkout_id bigint NOT NULL,
    modo text NOT NULL CHECK (modo IN ('sandbox','live')),
    vendedor_id text NOT NULL,
    pagamento_externo text NOT NULL,
    situacao text NOT NULL CHECK (situacao IN ('refunded','charged_back')),
    registrado_em timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (modo, vendedor_id, pagamento_externo),
    FOREIGN KEY (academia_id, checkout_id) REFERENCES mp_checkouts(academia_id, id)
);

CREATE TABLE mp_eventos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    checkout_id bigint NOT NULL,
    pagamento_externo text NOT NULL,
    situacao text NOT NULL,
    resultado text NOT NULL CHECK (resultado IN ('registrado','baixado','estornado','conflito')),
    detalhe text NOT NULL,
    ocorrencias bigint NOT NULL DEFAULT 1,
    primeiro_em timestamptz NOT NULL DEFAULT now(),
    ultimo_em timestamptz NOT NULL DEFAULT now(),
    UNIQUE (checkout_id, pagamento_externo, situacao, resultado, detalhe),
    FOREIGN KEY (academia_id, checkout_id) REFERENCES mp_checkouts(academia_id, id)
);

COMMIT;
