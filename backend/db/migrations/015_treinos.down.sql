BEGIN;

DROP TABLE disponibilidade_semanal;
ALTER TABLE treino_exercicios
    DROP COLUMN descricao, DROP COLUMN ficha, DROP COLUMN equipamento_id, DROP COLUMN orientacoes, DROP COLUMN descanso_segundos;
ALTER TABLE treinos
    DROP COLUMN concluido_em, DROP COLUMN atualizado_em, DROP COLUMN orientacoes,
    DROP COLUMN frequencia_semanal, DROP COLUMN tipo;
ALTER TABLE modelos_treino_exercicios
    DROP COLUMN equipamento_id, DROP COLUMN orientacoes, DROP COLUMN descanso_segundos;
ALTER TABLE modelos_treino
    DROP COLUMN atualizado_em, DROP COLUMN criado_em, DROP COLUMN arquivado_em,
    DROP COLUMN orientacoes, DROP COLUMN frequencia_semanal, DROP COLUMN tipo;
DROP TABLE equipamentos_treino;

COMMIT;
