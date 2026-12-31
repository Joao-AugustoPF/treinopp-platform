BEGIN;
CREATE TABLE produtos_loja (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    preco_centavos bigint NOT NULL CHECK (preco_centavos BETWEEN 1 AND 1000000000),
    saldo bigint NOT NULL DEFAULT 0 CHECK (saldo BETWEEN 0 AND 1000000000),
    UNIQUE (academia_id,id)
);
CREATE TABLE vendas_loja (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    produto_id bigint NOT NULL,
    vendedor_id bigint NOT NULL,
    criado_por bigint NOT NULL,
    treinador_id bigint,
    quantidade bigint NOT NULL CHECK (quantidade BETWEEN 1 AND 1000000),
    unitario_centavos bigint NOT NULL CHECK (unitario_centavos BETWEEN 1 AND 1000000000),
    valor_centavos bigint NOT NULL CHECK (valor_centavos = quantidade * unitario_centavos),
    realizada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    estornada_em timestamptz,
    motivo_estorno text,
    estornada_por bigint,
    chave text NOT NULL,
    resumo text NOT NULL,
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,criado_por,chave),
    FOREIGN KEY (academia_id,produto_id) REFERENCES produtos_loja(academia_id,id),
    FOREIGN KEY (academia_id,vendedor_id) REFERENCES vinculos(academia_id,usuario_id),
    FOREIGN KEY (academia_id,criado_por) REFERENCES vinculos(academia_id,usuario_id),
    FOREIGN KEY (academia_id,treinador_id) REFERENCES treinadores(academia_id,id),
    FOREIGN KEY (academia_id,estornada_por) REFERENCES vinculos(academia_id,usuario_id),
    CHECK ((estornada_em IS NULL AND motivo_estorno IS NULL AND estornada_por IS NULL) OR
           (estornada_em IS NOT NULL AND length(btrim(motivo_estorno)) BETWEEN 1 AND 500 AND estornada_por IS NOT NULL))
);
CREATE TABLE movimentacoes_loja (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    variacao bigint NOT NULL CHECK (variacao <> 0),
    motivo text NOT NULL CHECK (length(btrim(motivo)) BETWEEN 1 AND 500),
    venda_id bigint,
    tipo text NOT NULL CHECK (tipo IN ('ajuste','venda','estorno')),
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    chave text,
    resumo text,
    UNIQUE (academia_id,usuario_id,chave),
    UNIQUE (academia_id,venda_id,tipo),
    FOREIGN KEY (academia_id,produto_id) REFERENCES produtos_loja(academia_id,id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id),
    FOREIGN KEY (academia_id,venda_id) REFERENCES vendas_loja(academia_id,id),
    CHECK ((tipo='ajuste' AND venda_id IS NULL AND chave IS NOT NULL AND resumo IS NOT NULL) OR
           (tipo='venda' AND venda_id IS NOT NULL AND variacao < 0) OR
           (tipo='estorno' AND venda_id IS NOT NULL AND variacao > 0))
);
CREATE TABLE configuracoes_comissoes_loja (
    academia_id bigint PRIMARY KEY REFERENCES academias(id),
    vendedor_pontos integer NOT NULL CHECK (vendedor_pontos BETWEEN 0 AND 10000),
    treinador_pontos integer NOT NULL CHECK (treinador_pontos BETWEEN 0 AND 10000),
    CHECK (vendedor_pontos + treinador_pontos <= 10000)
);
CREATE TABLE comissoes_loja (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    venda_id bigint,
    pagamento_id bigint,
    vendedor_id bigint,
    treinador_id bigint,
    pontos integer NOT NULL CHECK (pontos BETWEEN 1 AND 10000),
    base_centavos bigint NOT NULL CHECK (base_centavos > 0),
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    acertada_em timestamptz,
    acertada_por bigint,
    UNIQUE (academia_id,venda_id,vendedor_id),
    UNIQUE (academia_id,venda_id,treinador_id),
    UNIQUE (academia_id,pagamento_id,vendedor_id),
    UNIQUE (academia_id,pagamento_id,treinador_id),
    FOREIGN KEY (academia_id,venda_id) REFERENCES vendas_loja(academia_id,id),
    FOREIGN KEY (academia_id,pagamento_id) REFERENCES pagamentos(academia_id,id),
    FOREIGN KEY (academia_id,vendedor_id) REFERENCES vinculos(academia_id,usuario_id),
    FOREIGN KEY (academia_id,treinador_id) REFERENCES treinadores(academia_id,id),
    FOREIGN KEY (academia_id,acertada_por) REFERENCES vinculos(academia_id,usuario_id),
    CHECK ((venda_id IS NULL) <> (pagamento_id IS NULL)),
    CHECK ((vendedor_id IS NULL) <> (treinador_id IS NULL)),
    CHECK ((acertada_em IS NULL) = (acertada_por IS NULL))
);
CREATE UNIQUE INDEX comissoes_loja_venda_vendedor ON comissoes_loja(academia_id,venda_id) WHERE venda_id IS NOT NULL AND vendedor_id IS NOT NULL;
CREATE UNIQUE INDEX comissoes_loja_venda_treinador ON comissoes_loja(academia_id,venda_id) WHERE venda_id IS NOT NULL AND treinador_id IS NOT NULL;
CREATE UNIQUE INDEX comissoes_loja_pagamento_vendedor ON comissoes_loja(academia_id,pagamento_id) WHERE pagamento_id IS NOT NULL AND vendedor_id IS NOT NULL;
CREATE UNIQUE INDEX comissoes_loja_pagamento_treinador ON comissoes_loja(academia_id,pagamento_id) WHERE pagamento_id IS NOT NULL AND treinador_id IS NOT NULL;
CREATE INDEX vendas_loja_periodo ON vendas_loja(academia_id,realizada_em DESC,id DESC);
CREATE INDEX movimentacoes_loja_produto ON movimentacoes_loja(academia_id,produto_id,id DESC);
CREATE INDEX comissoes_loja_periodo ON comissoes_loja(academia_id,criada_em DESC,id DESC);
CREATE VIEW central_vendas AS SELECT academia_id,realizada_em,valor_centavos,estornada_em FROM vendas_loja;
COMMIT;


