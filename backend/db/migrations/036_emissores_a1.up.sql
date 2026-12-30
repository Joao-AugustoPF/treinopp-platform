BEGIN;
CREATE TABLE fiscal_emissores_a1 (
    academia_id bigint PRIMARY KEY REFERENCES academias(id),
    conteudo bytea NOT NULL CHECK (octet_length(conteudo) BETWEEN 29 AND 1048576)
);
COMMIT;
