BEGIN;

CREATE TABLE academias (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY
);

CREATE TABLE usuarios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY
);

CREATE TABLE vinculos (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    ativo boolean NOT NULL DEFAULT true,
    CONSTRAINT vinculos_pk PRIMARY KEY (academia_id, usuario_id),
    CONSTRAINT vinculos_academia_fk FOREIGN KEY (academia_id) REFERENCES academias (id),
    CONSTRAINT vinculos_usuario_fk FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
);

COMMIT;
