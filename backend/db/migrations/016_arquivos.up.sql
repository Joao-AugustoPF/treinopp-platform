BEGIN;

CREATE TABLE arquivos_privados (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    chave text NOT NULL UNIQUE,
    tipo text NOT NULL CHECK (tipo IN ('image/jpeg','image/png','image/webp','video/mp4')),
    conteudo bytea NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (octet_length(conteudo) BETWEEN 1 AND CASE WHEN tipo='video/mp4' THEN 52428800 ELSE 10485760 END),
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,usuario_id,id),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos (academia_id,usuario_id)
);

CREATE TABLE links_arquivos (
    token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash)=32),
    academia_id bigint NOT NULL,
    arquivo_id bigint NOT NULL,
    expira_em timestamptz NOT NULL,
    FOREIGN KEY (academia_id,arquivo_id) REFERENCES arquivos_privados (academia_id,id) ON DELETE CASCADE
);
CREATE INDEX links_arquivos_expiracao ON links_arquivos (expira_em);

ALTER TABLE perfis_sociais ADD CONSTRAINT perfis_foto_arquivo FOREIGN KEY (academia_id,usuario_id,foto_id)
    REFERENCES arquivos_privados (academia_id,usuario_id,id);
ALTER TABLE publicacoes_sociais ADD CONSTRAINT publicacoes_midia_arquivo FOREIGN KEY (academia_id,autor_usuario_id,midia_id)
    REFERENCES arquivos_privados (academia_id,usuario_id,id);
ALTER TABLE exercicios ADD COLUMN video_id bigint,
    ADD FOREIGN KEY (academia_id,video_id) REFERENCES arquivos_privados (academia_id,id);
ALTER TABLE treino_exercicios ADD COLUMN video_id bigint,
    ADD FOREIGN KEY (academia_id,video_id) REFERENCES arquivos_privados (academia_id,id);

COMMIT;
