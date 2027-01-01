BEGIN;

CREATE TABLE ia_materiais (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    id uuid NOT NULL,
    versao integer NOT NULL DEFAULT 1 CHECK (versao>0),
    titulo text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 120),
    tipo text NOT NULL CHECK (tipo IN ('metodo','protocolo','documento','pdf','video','duvida','exemplo')),
    texto text NOT NULL CHECK (length(texto) BETWEEN 1 AND 32000),
    atendimento boolean NOT NULL DEFAULT false,
    video_id bigint,
    CHECK ((tipo='video')=(video_id IS NOT NULL)),
    PRIMARY KEY (academia_id,usuario_id,id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id,usuario_id,video_id) REFERENCES arquivos_privados(academia_id,usuario_id,id)
);
CREATE INDEX ia_materiais_video ON ia_materiais (academia_id,video_id) WHERE video_id IS NOT NULL;

COMMIT;
