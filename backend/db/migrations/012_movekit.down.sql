BEGIN;

DROP FUNCTION instalar_exercicios(bigint);
-- Preservar adaptações locais e exercícios de modelos e treinos existentes.
DELETE FROM exercicios e USING catalogo_movekit c
 WHERE e.movekit_id=c.id AND e.nome=c.nome AND e.descricao=c.descricao AND e.arquivado_em IS NULL
   AND NOT EXISTS (SELECT 1 FROM modelos_treino_exercicios m WHERE m.exercicio_id=e.id)
   AND NOT EXISTS (SELECT 1 FROM treino_exercicios t WHERE t.exercicio_id=e.id);
ALTER TABLE exercicios DROP COLUMN movekit_id;
DROP TABLE catalogo_movekit;

COMMIT;
