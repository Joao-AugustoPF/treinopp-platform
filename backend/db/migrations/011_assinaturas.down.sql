BEGIN;

DROP INDEX pagamentos_referencia_online;
DROP TRIGGER pagamentos_auditoria ON pagamentos;
DROP FUNCTION validar_auditoria_pagamento();
ALTER TABLE pagamentos
    DROP CONSTRAINT pagamentos_origem_forma_check,
    DROP COLUMN referencia_externa,
    DROP COLUMN conta_externa,
    DROP COLUMN provedor,
    DROP COLUMN estornado_por,
    DROP COLUMN motivo_baixa,
    DROP COLUMN baixado_por,
    DROP COLUMN origem;
ALTER TABLE pagamentos ADD CHECK (forma IN ('pix','dinheiro'));

DROP INDEX assinaturas_aluno_historico;
ALTER TABLE mensalidades DROP COLUMN aluno_id;
ALTER TABLE assinaturas DROP CONSTRAINT assinaturas_periodos_exclusivos;
ALTER TABLE assinaturas
    DROP CONSTRAINT assinaturas_aluno_identidade,
    DROP COLUMN cancelamento_efetivo,
    DROP COLUMN cancelada_em,
    DROP COLUMN fim,
    DROP COLUMN condicoes,
    DROP COLUMN nome_plano;
ALTER TABLE planos DROP COLUMN condicoes, DROP COLUMN ativo;

COMMIT;
