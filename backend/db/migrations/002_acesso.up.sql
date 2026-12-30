BEGIN;

ALTER TABLE academias ADD COLUMN nome text NOT NULL DEFAULT '';
ALTER TABLE academias ADD COLUMN fuso text NOT NULL DEFAULT 'America/Sao_Paulo';
ALTER TABLE usuarios ADD COLUMN issuer text NOT NULL;
ALTER TABLE usuarios ADD COLUMN subject text NOT NULL;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_identidade_unique UNIQUE (issuer, subject);
CREATE TABLE papeis_do_vinculo (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    papel text NOT NULL CHECK (papel IN ('admin', 'recepcao', 'treinador', 'aluno')),
    PRIMARY KEY (academia_id, usuario_id, papel),
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos (academia_id, usuario_id) ON DELETE CASCADE
);

COMMIT;
