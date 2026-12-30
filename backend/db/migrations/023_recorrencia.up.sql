BEGIN;

CREATE TABLE mp_recorrencias (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    assinatura_id bigint NOT NULL,
    vendedor_id text NOT NULL CHECK (vendedor_id ~ '^[1-9][0-9]*$'),
    modo text NOT NULL CHECK (modo IN ('sandbox','live')),
    referencia text NOT NULL UNIQUE,
    preapproval_id text,
    despachada boolean NOT NULL DEFAULT false,
    situacao text NOT NULL CHECK (situacao IN ('pendente','autorizada','pausada','cancelando','cancelada')),
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    inicio_em timestamptz NOT NULL,
    fim_em timestamptz NOT NULL CHECK (fim_em >= inicio_em),
    primeira_competencia date NOT NULL CHECK (extract(day FROM primeira_competencia)=1),
    ultima_competencia date NOT NULL CHECK (extract(day FROM ultima_competencia)=1 AND ultima_competencia >= primeira_competencia),
    url text,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id, id),
    UNIQUE (modo, vendedor_id, preapproval_id),
    FOREIGN KEY (academia_id, assinatura_id) REFERENCES assinaturas(academia_id, id)
);
CREATE UNIQUE INDEX mp_recorrencias_aberta ON mp_recorrencias(academia_id,assinatura_id,modo)
    WHERE situacao <> 'cancelada';

CREATE TABLE mp_recorrencia_parcelas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    recorrencia_id bigint NOT NULL,
    mensalidade_id bigint NOT NULL,
    competencia date NOT NULL CHECK (extract(day FROM competencia)=1),
    vendedor_id text NOT NULL,
    modo text NOT NULL CHECK (modo IN ('sandbox','live')),
    parcela_externa text NOT NULL,
    pagamento_externo text,
    situacao text NOT NULL,
    terminal boolean NOT NULL DEFAULT false,
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (modo, vendedor_id, parcela_externa),
    UNIQUE (modo, vendedor_id, pagamento_externo),
    FOREIGN KEY (academia_id, recorrencia_id) REFERENCES mp_recorrencias(academia_id, id),
    FOREIGN KEY (academia_id, mensalidade_id) REFERENCES mensalidades(academia_id, id)
);

CREATE TABLE mp_recorrencia_pendencias (
    academia_id bigint NOT NULL,
    recorrencia_id bigint NOT NULL,
    parcela_externa text NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (academia_id, recorrencia_id, parcela_externa),
    FOREIGN KEY (academia_id, recorrencia_id) REFERENCES mp_recorrencias(academia_id, id)
);

COMMIT;
