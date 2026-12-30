BEGIN;

CREATE TABLE perfis_sociais (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    nome text CHECK (nome IS NULL OR length(btrim(nome)) BETWEEN 1 AND 160),
    foto_id bigint CHECK (foto_id IS NULL OR foto_id > 0),
    preferencias jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(preferencias) = 'object'),
    privacidade jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(privacidade) = 'object'),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (academia_id, usuario_id),
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos (academia_id, usuario_id)
);

CREATE TABLE publicacoes_sociais (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    autor_usuario_id bigint NOT NULL,
    conteudo text NOT NULL DEFAULT '' CHECK (length(conteudo) <= 4000),
    midia_id bigint CHECK (midia_id IS NULL OR midia_id > 0),
    notificar boolean NOT NULL DEFAULT false,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (length(btrim(conteudo)) > 0 OR midia_id IS NOT NULL),
    UNIQUE (academia_id, id),
    FOREIGN KEY (academia_id, autor_usuario_id) REFERENCES vinculos (academia_id, usuario_id)
);
CREATE INDEX publicacoes_sociais_feed ON publicacoes_sociais (academia_id, criado_em DESC, id DESC);

CREATE TABLE curtidas_sociais (
    academia_id bigint NOT NULL,
    publicacao_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    PRIMARY KEY (academia_id, publicacao_id, usuario_id),
    FOREIGN KEY (academia_id, publicacao_id) REFERENCES publicacoes_sociais (academia_id, id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos (academia_id, usuario_id)
);

CREATE TABLE seguimentos_sociais (
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    treinador_id bigint NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (academia_id, usuario_id, treinador_id),
    FOREIGN KEY (academia_id, usuario_id) REFERENCES vinculos (academia_id, usuario_id),
    FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores (academia_id, id)
);

CREATE TABLE avaliacoes_fisicas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    autor_usuario_id bigint NOT NULL,
    data timestamptz NOT NULL,
    observacoes text CHECK (observacoes IS NULL OR length(observacoes) <= 4000),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id, aluno_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos (academia_id, id),
    FOREIGN KEY (academia_id, autor_usuario_id) REFERENCES vinculos (academia_id, usuario_id)
);
CREATE INDEX avaliacoes_fisicas_historico ON avaliacoes_fisicas (academia_id, aluno_id, data DESC, id DESC);

CREATE TABLE metricas_fisicas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    autor_usuario_id bigint NOT NULL,
    avaliacao_id bigint,
    tipo text NOT NULL CHECK (tipo IN ('weight','body_fat_pct','lean_mass_pct','bmi','muscle_mass','bone_mass',
        'body_water_pct','bmr','metabolic_age','visceral_fat','waist_circ','hip_circ','wh_ratio','chest_circ',
        'arm_circ','thigh_circ','calf_circ','rest_hr','bp_systolic','bp_diastolic','vo2max','height','body_temp')),
    valor double precision NOT NULL CHECK (valor > 0 AND valor < 'Infinity'::double precision),
    unidade text NOT NULL CHECK (unidade IN ('kg','%','kg/m2','kcal/dia','anos','nivel','cm','razao','bpm','mmHg','ml/kg/min','°C')),
    registrado_em timestamptz NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (
        (tipo IN ('weight','muscle_mass','bone_mass') AND unidade = 'kg') OR
        (tipo IN ('body_fat_pct','lean_mass_pct','body_water_pct') AND unidade = '%' AND valor <= 100) OR
        (tipo = 'bmi' AND unidade = 'kg/m2') OR
        (tipo = 'bmr' AND unidade = 'kcal/dia') OR
        (tipo = 'metabolic_age' AND unidade = 'anos') OR
        (tipo = 'visceral_fat' AND unidade = 'nivel') OR
        (tipo IN ('waist_circ','hip_circ','chest_circ','arm_circ','thigh_circ','calf_circ','height') AND unidade = 'cm') OR
        (tipo = 'wh_ratio' AND unidade = 'razao') OR
        (tipo = 'rest_hr' AND unidade = 'bpm') OR
        (tipo IN ('bp_systolic','bp_diastolic') AND unidade = 'mmHg') OR
        (tipo = 'vo2max' AND unidade = 'ml/kg/min') OR
        (tipo = 'body_temp' AND unidade = '°C')
    ),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos (academia_id, id),
    FOREIGN KEY (academia_id, autor_usuario_id) REFERENCES vinculos (academia_id, usuario_id),
    FOREIGN KEY (academia_id, aluno_id, avaliacao_id) REFERENCES avaliacoes_fisicas (academia_id, aluno_id, id)
);
CREATE INDEX metricas_fisicas_historico ON metricas_fisicas (academia_id, aluno_id, registrado_em DESC, id DESC);
CREATE UNIQUE INDEX metricas_fisicas_avaliacao_tipo ON metricas_fisicas (academia_id, avaliacao_id, tipo) WHERE avaliacao_id IS NOT NULL;

COMMIT;
