BEGIN;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM wa_conversas WHERE substituida_em IS NOT NULL) THEN
        RAISE EXCEPTION 'A reversão requer migração das conversas históricas por aluno';
    END IF;
END $$;
CREATE OR REPLACE VIEW wa_situacao_conversas AS
SELECT c.academia_id, c.id AS conversa_id, a.provedor,
       CASE
          WHEN c.estado='encerrada' THEN 'encerrada'
          WHEN NOT a.ativo OR (a.provedor='evolution' AND a.evolution_estado<>'conectado') THEN 'desconectado'
          WHEN EXISTS (SELECT 1 FROM wa_opt_out o WHERE o.academia_id=c.academia_id AND o.telefone=c.telefone) THEN 'opt_out'
          WHEN a.provedor='oficial' AND (c.ultima_entrada IS NULL OR c.ultima_entrada<=now()-interval '24 hours') THEN 'janela'
          ELSE NULL
       END AS bloqueio
FROM wa_conversas c JOIN wa_canais a ON a.academia_id=c.academia_id AND a.id=c.canal_id;
DROP INDEX wa_conversa_atual;
ALTER TABLE wa_conversas
    DROP CONSTRAINT wa_conversa_substituida_encerrada,
    DROP COLUMN substituida_em,
    ADD UNIQUE (academia_id,canal_id,telefone);
COMMIT;
