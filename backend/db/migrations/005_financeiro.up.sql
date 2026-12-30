BEGIN;

CREATE TABLE planos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    duracao_meses integer NOT NULL CHECK (duracao_meses BETWEEN 1 AND 1200),
    UNIQUE (academia_id, id)
);

CREATE TABLE assinaturas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    aluno_id bigint NOT NULL,
    plano_id bigint NOT NULL,
    inicio date NOT NULL,
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    duracao_meses integer NOT NULL CHECK (duracao_meses BETWEEN 1 AND 1200),
    UNIQUE (academia_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id),
    FOREIGN KEY (academia_id, plano_id) REFERENCES planos(academia_id, id)
);

CREATE TABLE mensalidades (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    assinatura_id bigint NOT NULL,
    competencia date NOT NULL CHECK (extract(day from competencia) = 1),
    vencimento date NOT NULL,
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    UNIQUE (academia_id, id),
    UNIQUE (academia_id, assinatura_id, competencia),
    FOREIGN KEY (academia_id, assinatura_id) REFERENCES assinaturas(academia_id, id)
);

CREATE TABLE pagamentos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    mensalidade_id bigint NOT NULL,
    forma text NOT NULL CHECK (forma IN ('pix', 'dinheiro')),
    pago_em timestamptz NOT NULL DEFAULT now(),
    estornado_em timestamptz,
    motivo_estorno text,
    CHECK ((estornado_em IS NULL AND motivo_estorno IS NULL) OR
           (estornado_em IS NOT NULL AND motivo_estorno IS NOT NULL AND length(btrim(motivo_estorno)) > 0)),
    FOREIGN KEY (academia_id, mensalidade_id) REFERENCES mensalidades(academia_id, id)
);

CREATE UNIQUE INDEX pagamentos_baixa_ativa ON pagamentos (academia_id, mensalidade_id)
    WHERE estornado_em IS NULL;

COMMIT;
