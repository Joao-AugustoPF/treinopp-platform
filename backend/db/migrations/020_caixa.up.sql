BEGIN;
CREATE TABLE despesas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    autor_id bigint NOT NULL,
    chave text NOT NULL CHECK (length(chave) BETWEEN 1 AND 128),
    data date NOT NULL,
    categoria text NOT NULL CHECK (length(btrim(categoria)) BETWEEN 1 AND 100),
    descricao text NOT NULL CHECK (length(btrim(descricao)) BETWEEN 1 AND 500),
    valor_centavos bigint NOT NULL CHECK (valor_centavos BETWEEN 1 AND 9007199254740991),
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    cancelada_em timestamptz,
    cancelada_por bigint,
    UNIQUE (academia_id, chave),
    FOREIGN KEY (academia_id, autor_id) REFERENCES vinculos(academia_id, usuario_id),
    FOREIGN KEY (academia_id, cancelada_por) REFERENCES vinculos(academia_id, usuario_id),
    CHECK ((cancelada_em IS NULL) = (cancelada_por IS NULL))
);
CREATE INDEX despesas_mes ON despesas(academia_id, data DESC, id DESC);
CREATE INDEX pagamentos_caixa_pago ON pagamentos(academia_id, pago_em);
CREATE INDEX pagamentos_caixa_estorno ON pagamentos(academia_id, estornado_em) WHERE estornado_em IS NOT NULL;
COMMIT;
