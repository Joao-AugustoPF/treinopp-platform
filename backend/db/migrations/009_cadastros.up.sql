BEGIN;

ALTER TABLE academias
    ADD COLUMN telefone text,
    ADD COLUMN endereco jsonb CHECK (endereco IS NULL OR jsonb_typeof(endereco) = 'object'),
    ADD COLUMN latitude double precision CHECK (latitude BETWEEN -90 AND 90),
    ADD COLUMN longitude double precision CHECK (longitude BETWEEN -180 AND 180),
    ADD COLUMN criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp();

ALTER TABLE treinadores
    ADD COLUMN status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','inativo','ferias','afastado')),
    ADD COLUMN telefone text,
    ADD COLUMN data_nascimento date,
    ADD COLUMN cpf text CHECK (cpf IS NULL OR cpf ~ '^[0-9]{11}$'),
    ADD COLUMN endereco jsonb CHECK (endereco IS NULL OR jsonb_typeof(endereco) = 'object'),
    ADD COLUMN foto text,
    ADD COLUMN especialidades jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(especialidades) = 'array'),
    ADD COLUMN biografia text,
    ADD COLUMN certificacoes jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(certificacoes) = 'array'),
    ADD COLUMN criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp();

ALTER TABLE alunos
    ADD COLUMN status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','inativo','pendente','bloqueado')),
    ADD COLUMN max_reservas integer NOT NULL DEFAULT 0 CHECK (max_reservas >= 0),
    ADD COLUMN treinador_id bigint,
    ADD COLUMN cpf text CHECK (cpf IS NULL OR cpf ~ '^[0-9]{11}$'),
    ADD COLUMN endereco jsonb CHECK (endereco IS NULL OR jsonb_typeof(endereco) = 'object'),
    ADD COLUMN criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD CONSTRAINT alunos_treinador_fk FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores(academia_id, id);

ALTER TABLE exercicios
    ADD COLUMN arquivado_em timestamptz,
    ADD COLUMN criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp();

COMMIT;
