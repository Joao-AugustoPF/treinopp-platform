BEGIN;

ALTER TABLE pagamentos ADD CONSTRAINT pagamentos_academia_identidade UNIQUE (academia_id, id);

CREATE TABLE fiscal_configuracoes (
    academia_id bigint PRIMARY KEY REFERENCES academias(id),
    ativa boolean NOT NULL DEFAULT false,
    documento text,
    ambiente text CHECK (ambiente IN ('producao','homologacao')),
    serie integer CHECK (serie BETWEEN 0 AND 99999),
    CHECK (NOT ativa OR (documento IS NOT NULL AND ambiente IS NOT NULL AND serie IS NOT NULL))
);
CREATE TABLE fiscal_planos (
    academia_id bigint NOT NULL REFERENCES fiscal_configuracoes(academia_id),
    plano_id bigint NOT NULL,
    PRIMARY KEY (academia_id, plano_id),
    FOREIGN KEY (academia_id, plano_id) REFERENCES planos(academia_id, id)
);

-- A sequência é compartilhada inclusive quando o documento usa mais de um espaço.
CREATE TABLE fiscal_sequencias (
    documento text NOT NULL,
    ambiente text NOT NULL CHECK (ambiente IN ('producao','homologacao')),
    serie integer NOT NULL CHECK (serie BETWEEN 0 AND 99999),
    ultimo bigint NOT NULL CHECK (ultimo BETWEEN 1 AND 999999999999999),
    PRIMARY KEY (documento, ambiente, serie)
);
CREATE TABLE fiscal_notas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    pagamento_id bigint NOT NULL,
    plano_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    competencia date NOT NULL CHECK (extract(day FROM competencia)=1),
    valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
    descricao text NOT NULL,
    situacao text NOT NULL DEFAULT 'pendente' CHECK (situacao IN
        ('pendente','dados_pendentes','enviando','incerta','rejeitada','emitida','bloqueada')),
    motivo text NOT NULL DEFAULT '' CHECK (motivo IN ('','dados','emissor','rejeicao','indisponivel','limite','estorno')),
    precisa_revisao boolean NOT NULL DEFAULT false,
    documento text NOT NULL,
    ambiente text NOT NULL CHECK (ambiente IN ('producao','homologacao')),
    serie integer NOT NULL CHECK (serie BETWEEN 0 AND 99999),
    numero bigint,
    emissao_em text,
    id_dps text,
    xml_assinado bytea,
    chave text,
    tentativas integer NOT NULL DEFAULT 0 CHECK (tentativas >= 0),
    execucao bigint NOT NULL DEFAULT 0,
    executar_apos timestamptz NOT NULL DEFAULT clock_timestamp(),
    reserva_ate timestamptz,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id, id),
    UNIQUE (academia_id, pagamento_id),
    UNIQUE (documento, ambiente, serie, numero),
    FOREIGN KEY (academia_id, pagamento_id) REFERENCES pagamentos(academia_id, id),
    FOREIGN KEY (academia_id, plano_id) REFERENCES planos(academia_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id),
    CHECK ((numero IS NULL AND emissao_em IS NULL
            AND id_dps IS NULL AND xml_assinado IS NULL)
        OR (emissao_em IS NOT NULL
            AND numero IS NOT NULL AND id_dps IS NOT NULL AND xml_assinado IS NOT NULL)),
    CHECK ((situacao='emitida' AND chave IS NOT NULL) OR (situacao<>'emitida' AND chave IS NULL))
);
CREATE INDEX fiscal_notas_fila ON fiscal_notas (executar_apos, id)
    WHERE situacao IN ('pendente','enviando','incerta');

CREATE FUNCTION fiscal_enfileirar_pagamento() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.estornado_em IS NOT NULL THEN RETURN NEW; END IF;
    INSERT INTO fiscal_notas (academia_id,pagamento_id,plano_id,aluno_id,competencia,valor_centavos,descricao,documento,ambiente,serie)
    SELECT NEW.academia_id, NEW.id, s.plano_id, m.aluno_id, m.competencia, m.valor_centavos, s.nome_plano,c.documento,c.ambiente,c.serie
    FROM mensalidades m
    JOIN assinaturas s ON s.academia_id=m.academia_id AND s.id=m.assinatura_id
    JOIN planos p ON p.academia_id=s.academia_id AND p.id=s.plano_id AND p.ativo
    JOIN fiscal_configuracoes c ON c.academia_id=m.academia_id AND c.ativa
    JOIN fiscal_planos fp ON fp.academia_id=c.academia_id AND fp.plano_id=p.id
    WHERE m.academia_id=NEW.academia_id AND m.id=NEW.mensalidade_id
    ON CONFLICT (academia_id,pagamento_id) DO NOTHING;
    RETURN NEW;
END;
$$;
CREATE TRIGGER fiscal_pagamento_confirmado AFTER INSERT ON pagamentos
    FOR EACH ROW EXECUTE FUNCTION fiscal_enfileirar_pagamento();

CREATE FUNCTION fiscal_sinalizar_estorno() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.estornado_em IS NULL AND NEW.estornado_em IS NOT NULL THEN
        UPDATE fiscal_notas SET
            precisa_revisao = situacao IN ('enviando','incerta','emitida') OR precisa_revisao,
            situacao = CASE WHEN situacao IN ('pendente','dados_pendentes','rejeitada') THEN 'bloqueada' ELSE situacao END,
            motivo = CASE WHEN situacao IN ('pendente','dados_pendentes','rejeitada') THEN 'estorno' ELSE motivo END,
            executar_apos = CASE WHEN situacao='incerta' THEN clock_timestamp() ELSE executar_apos END
        WHERE academia_id=NEW.academia_id AND pagamento_id=NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER fiscal_pagamento_estornado AFTER UPDATE OF estornado_em ON pagamentos
    FOR EACH ROW EXECUTE FUNCTION fiscal_sinalizar_estorno();

COMMIT;

