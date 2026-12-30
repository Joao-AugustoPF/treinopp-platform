BEGIN;

ALTER TABLE exercicios DROP COLUMN atualizado_em, DROP COLUMN criado_em, DROP COLUMN arquivado_em;
ALTER TABLE alunos DROP CONSTRAINT alunos_treinador_fk, DROP COLUMN atualizado_em, DROP COLUMN criado_em,
    DROP COLUMN endereco, DROP COLUMN cpf, DROP COLUMN treinador_id, DROP COLUMN max_reservas, DROP COLUMN status;
ALTER TABLE treinadores DROP COLUMN atualizado_em, DROP COLUMN criado_em, DROP COLUMN certificacoes,
    DROP COLUMN biografia, DROP COLUMN especialidades, DROP COLUMN foto, DROP COLUMN endereco, DROP COLUMN cpf,
    DROP COLUMN data_nascimento, DROP COLUMN telefone, DROP COLUMN status;
ALTER TABLE academias DROP COLUMN atualizado_em, DROP COLUMN criado_em, DROP COLUMN longitude,
    DROP COLUMN latitude, DROP COLUMN endereco, DROP COLUMN telefone;

COMMIT;
