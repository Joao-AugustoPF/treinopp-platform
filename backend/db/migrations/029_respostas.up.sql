BEGIN;
CREATE TABLE wa_respostas_rapidas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    titulo text NOT NULL CHECK (titulo = btrim(titulo) AND length(titulo) BETWEEN 1 AND 100),
    atalho text CHECK (atalho IS NULL OR atalho ~ '^/?[A-Za-z0-9_-]{1,40}$'),
    conteudo text NOT NULL CHECK (length(conteudo) BETWEEN 1 AND 4096 AND length(btrim(conteudo)) > 0),
    UNIQUE (academia_id,id)
);
CREATE UNIQUE INDEX wa_respostas_titulo ON wa_respostas_rapidas (academia_id,lower(titulo));
CREATE UNIQUE INDEX wa_respostas_atalho ON wa_respostas_rapidas (academia_id,lower(ltrim(atalho,'/'))) WHERE atalho IS NOT NULL;
COMMIT;
