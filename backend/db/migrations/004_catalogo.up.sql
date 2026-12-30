BEGIN;

CREATE TABLE treinadores (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    usuario_id bigint,
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    email text NOT NULL CHECK (length(btrim(email)) BETWEEN 1 AND 254),
    UNIQUE (academia_id, id),
    UNIQUE (academia_id, usuario_id),
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos(academia_id, usuario_id)
);

CREATE UNIQUE INDEX treinadores_email_normalizado
    ON treinadores (academia_id, lower(btrim(email)));

CREATE TABLE exercicios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    descricao text CHECK (length(descricao) <= 2000),
    UNIQUE (academia_id, id)
);

CREATE UNIQUE INDEX exercicios_nome_normalizado
    ON exercicios (academia_id, lower(btrim(nome)));

COMMIT;
