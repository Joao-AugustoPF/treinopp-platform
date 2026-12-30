BEGIN;

ALTER TABLE planos
    ADD COLUMN ativo boolean NOT NULL DEFAULT true,
    ADD COLUMN condicoes text NOT NULL DEFAULT '' CHECK (length(condicoes) <= 2000);

ALTER TABLE assinaturas
    ADD COLUMN nome_plano text,
    ADD COLUMN condicoes text,
    ADD COLUMN fim date,
    ADD COLUMN cancelada_em timestamptz,
    ADD COLUMN cancelamento_efetivo date;

UPDATE assinaturas s SET nome_plano=p.nome, condicoes=p.condicoes,
    fim=(s.inicio + make_interval(months => s.duracao_meses))::date - 1
    FROM planos p WHERE p.academia_id=s.academia_id AND p.id=s.plano_id;

ALTER TABLE assinaturas
    ALTER COLUMN nome_plano SET NOT NULL,
    ALTER COLUMN condicoes SET NOT NULL,
    ALTER COLUMN fim SET NOT NULL,
    ADD CHECK (length(btrim(nome_plano)) BETWEEN 1 AND 160 AND length(condicoes) <= 2000),
    ADD CHECK (fim >= inicio),
    ADD CHECK ((cancelada_em IS NULL AND cancelamento_efetivo IS NULL) OR
        (cancelada_em IS NOT NULL AND cancelamento_efetivo IS NOT NULL AND cancelamento_efetivo BETWEEN inicio AND fim + 1)),
    ADD CONSTRAINT assinaturas_periodos_exclusivos EXCLUDE USING gist (academia_id WITH =, aluno_id WITH =,
        daterange(inicio, coalesce(cancelamento_efetivo, fim + 1), '[)') WITH &&);

CREATE INDEX assinaturas_aluno_historico ON assinaturas (academia_id, aluno_id, inicio DESC, id DESC);
ALTER TABLE assinaturas ADD CONSTRAINT assinaturas_aluno_identidade UNIQUE (academia_id, id, aluno_id);
ALTER TABLE mensalidades ADD COLUMN aluno_id bigint;
UPDATE mensalidades m SET aluno_id=s.aluno_id FROM assinaturas s
    WHERE s.academia_id=m.academia_id AND s.id=m.assinatura_id;
ALTER TABLE mensalidades
    ALTER COLUMN aluno_id SET NOT NULL,
    ADD FOREIGN KEY (academia_id, assinatura_id, aluno_id) REFERENCES assinaturas(academia_id, id, aluno_id),
    ADD UNIQUE (academia_id, aluno_id, competencia);

ALTER TABLE pagamentos
    DROP CONSTRAINT pagamentos_forma_check,
    ADD COLUMN origem text NOT NULL DEFAULT 'manual' CHECK (origem IN ('manual', 'online')),
    ADD COLUMN baixado_por bigint,
    ADD COLUMN motivo_baixa text CHECK (length(btrim(motivo_baixa)) BETWEEN 1 AND 500),
    ADD COLUMN estornado_por bigint,
    ADD COLUMN provedor text,
    ADD COLUMN conta_externa text,
    ADD COLUMN referencia_externa text,
    ADD FOREIGN KEY (academia_id, baixado_por) REFERENCES vinculos(academia_id, usuario_id),
    ADD FOREIGN KEY (academia_id, estornado_por) REFERENCES vinculos(academia_id, usuario_id),
    ADD CONSTRAINT pagamentos_origem_forma_check CHECK (
        (origem = 'manual' AND forma IN ('pix','dinheiro')) OR
        (origem = 'online' AND forma IN ('pix','cartao_credito','cartao_debito'))),
    ADD CHECK (estornado_por IS NULL OR estornado_em IS NOT NULL),
    ADD CHECK ((origem = 'manual' AND provedor IS NULL AND conta_externa IS NULL AND referencia_externa IS NULL) OR
        (origem = 'online' AND provedor IS NOT NULL AND length(btrim(provedor)) > 0
         AND conta_externa IS NOT NULL AND length(btrim(conta_externa)) > 0
         AND referencia_externa IS NOT NULL AND length(btrim(referencia_externa)) > 0));

CREATE UNIQUE INDEX pagamentos_referencia_online ON pagamentos (academia_id, provedor, conta_externa, referencia_externa)
    WHERE origem = 'online';

CREATE FUNCTION validar_auditoria_pagamento() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.origem = 'manual' AND
       (NEW.baixado_por IS NULL OR NEW.motivo_baixa IS NULL) THEN
        RAISE EXCEPTION 'Baixa manual exige autor e motivo' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.estornado_em IS NULL AND NEW.estornado_em IS NOT NULL
       AND NEW.origem = 'manual' AND NEW.estornado_por IS NULL THEN
        RAISE EXCEPTION 'Estorno manual exige autor' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER pagamentos_auditoria BEFORE INSERT OR UPDATE ON pagamentos
    FOR EACH ROW EXECUTE FUNCTION validar_auditoria_pagamento();

COMMIT;
