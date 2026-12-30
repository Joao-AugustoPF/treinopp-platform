BEGIN;

CREATE TABLE alunos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias (id),
    usuario_id bigint,
    nome text NOT NULL,
    email text NOT NULL,
    telefone text NOT NULL,
    data_nascimento date NOT NULL,
    CONSTRAINT alunos_academia_id_unico UNIQUE (academia_id, id),
    CONSTRAINT alunos_academia_usuario_unico UNIQUE (academia_id, usuario_id),
    CONSTRAINT alunos_vinculo_fk FOREIGN KEY (academia_id, usuario_id)
        REFERENCES vinculos (academia_id, usuario_id)
);

CREATE UNIQUE INDEX alunos_academia_email_unico ON alunos (academia_id, lower(email));

CREATE TABLE convites_alunos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    resumo bytea NOT NULL UNIQUE,
    expira_em timestamptz NOT NULL,
    usado_em timestamptz,
    revogado_em timestamptz,
    CONSTRAINT convites_alunos_aluno_fk FOREIGN KEY (academia_id, aluno_id)
        REFERENCES alunos (academia_id, id)
);

CREATE UNIQUE INDEX convites_alunos_pendente_unico ON convites_alunos (academia_id, aluno_id)
    WHERE usado_em IS NULL AND revogado_em IS NULL;

COMMIT;
