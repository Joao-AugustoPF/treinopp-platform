BEGIN;

CREATE TABLE equipamentos_treino (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    arquivado_em timestamptz,
    UNIQUE (academia_id, id)
);
CREATE UNIQUE INDEX equipamentos_treino_nome ON equipamentos_treino (academia_id, lower(btrim(nome)));

ALTER TABLE modelos_treino
    ADD COLUMN tipo text NOT NULL DEFAULT '',
    ADD COLUMN frequencia_semanal integer NOT NULL DEFAULT 0 CHECK (frequencia_semanal BETWEEN 0 AND 7),
    ADD COLUMN orientacoes text NOT NULL DEFAULT '',
    ADD COLUMN arquivado_em timestamptz,
    ADD COLUMN criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp();
ALTER TABLE modelos_treino_exercicios
    ADD COLUMN descanso_segundos integer NOT NULL DEFAULT 0 CHECK (descanso_segundos BETWEEN 0 AND 3600),
    ADD COLUMN orientacoes text NOT NULL DEFAULT '',
    ADD COLUMN equipamento_id bigint,
    ADD FOREIGN KEY (academia_id, equipamento_id) REFERENCES equipamentos_treino(academia_id, id);
ALTER TABLE treinos
    ADD COLUMN tipo text NOT NULL DEFAULT '',
    ADD COLUMN frequencia_semanal integer NOT NULL DEFAULT 0 CHECK (frequencia_semanal BETWEEN 0 AND 7),
    ADD COLUMN orientacoes text NOT NULL DEFAULT '',
    ADD COLUMN atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ADD COLUMN concluido_em timestamptz;
ALTER TABLE treino_exercicios
    ADD COLUMN descanso_segundos integer NOT NULL DEFAULT 0 CHECK (descanso_segundos BETWEEN 0 AND 3600),
    ADD COLUMN orientacoes text NOT NULL DEFAULT '',
    ADD COLUMN equipamento_id bigint,
    ADD COLUMN ficha jsonb,
    ADD COLUMN descricao text NOT NULL DEFAULT '',
    ADD FOREIGN KEY (academia_id, equipamento_id) REFERENCES equipamentos_treino(academia_id, id);

CREATE TABLE disponibilidade_semanal (
    academia_id bigint NOT NULL,
    treinador_id bigint NOT NULL,
    dia_semana integer NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
    inicio_minuto integer NOT NULL CHECK (inicio_minuto BETWEEN 0 AND 1439),
    fim_minuto integer NOT NULL CHECK (fim_minuto BETWEEN 1 AND 1440 AND fim_minuto > inicio_minuto),
    duracao_minutos integer NOT NULL CHECK (duracao_minutos BETWEEN 5 AND 1440),
    intervalo_minutos integer NOT NULL CHECK (intervalo_minutos BETWEEN 0 AND 1440),
    local text NOT NULL CHECK (length(btrim(local)) BETWEEN 1 AND 160),
    PRIMARY KEY (academia_id, treinador_id, dia_semana, inicio_minuto),
    FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores(academia_id, id),
    EXCLUDE USING gist (academia_id WITH =, treinador_id WITH =, dia_semana WITH =,
        int4range(inicio_minuto, fim_minuto, '[)') WITH &&)
);

COMMIT;
