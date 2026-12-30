BEGIN;
CREATE TABLE wa_distribuicao (
    academia_id bigint PRIMARY KEY REFERENCES academias(id),
    modo text NOT NULL CHECK (modo IN ('manual','menor_carga','treinador'))
);
CREATE TABLE wa_atendentes (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    disponivel boolean NOT NULL DEFAULT true,
    ultimo_atendimento timestamptz,
    PRIMARY KEY (academia_id,usuario_id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id)
);
CREATE INDEX wa_conversas_carga ON wa_conversas (academia_id,responsavel_id) WHERE estado='aberta';
COMMIT;
