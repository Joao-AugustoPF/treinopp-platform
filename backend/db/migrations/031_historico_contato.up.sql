BEGIN;

-- Uma troca de aluno não transfere mensagens anteriores a quem herdou o telefone.
ALTER TABLE wa_conversas
    ADD COLUMN substituida_em timestamptz,
    ADD CONSTRAINT wa_conversa_substituida_encerrada CHECK (substituida_em IS NULL OR estado='encerrada'),
    DROP CONSTRAINT wa_conversas_academia_id_canal_id_telefone_key;
CREATE UNIQUE INDEX wa_conversa_atual ON wa_conversas(academia_id,canal_id,telefone)
    WHERE substituida_em IS NULL;

CREATE OR REPLACE VIEW wa_situacao_conversas AS
SELECT c.academia_id, c.id AS conversa_id, a.provedor,
       CASE
          WHEN c.substituida_em IS NOT NULL OR c.aluno_id IS DISTINCT FROM ct.aluno_id THEN 'contato_alterado'
          WHEN c.estado='encerrada' THEN 'encerrada'
          WHEN NOT a.ativo OR (a.provedor='evolution' AND a.evolution_estado<>'conectado') THEN 'desconectado'
          WHEN EXISTS (SELECT 1 FROM wa_opt_out o WHERE o.academia_id=c.academia_id AND o.telefone=c.telefone) THEN 'opt_out'
          WHEN a.provedor='oficial' AND (c.ultima_entrada IS NULL OR c.ultima_entrada<=now()-interval '24 hours') THEN 'janela'
          ELSE NULL
       END AS bloqueio
FROM wa_conversas c JOIN wa_canais a ON a.academia_id=c.academia_id AND a.id=c.canal_id
LEFT JOIN wa_contatos ct ON ct.academia_id=c.academia_id AND ct.telefone=c.telefone;

COMMIT;
