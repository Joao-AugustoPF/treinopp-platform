BEGIN;

CREATE TABLE ia_configuracoes (
    academia_id bigint PRIMARY KEY REFERENCES academias (id),
    provedor text NOT NULL DEFAULT 'openai' CHECK (provedor IN ('openai', 'anthropic')),
    respostas boolean NOT NULL DEFAULT false,
    treinos boolean NOT NULL DEFAULT false
);

-- O dia da cota é UTC. Uma chamada admitida consome uma unidade, inclusive se falhar.
CREATE TABLE ia_consumo_diario (
    academia_id bigint NOT NULL REFERENCES academias (id),
    dia date NOT NULL,
    qtd integer NOT NULL CHECK (qtd > 0),
    PRIMARY KEY (academia_id, dia)
);

-- Apenas contagens agregadas, sem conteúdo ou identificação de pessoas.
CREATE TABLE ia_metricas_diarias (
    academia_id bigint NOT NULL REFERENCES academias (id),
    dia date NOT NULL,
    provedor text NOT NULL CHECK (provedor IN ('openai', 'anthropic')),
    finalidade text NOT NULL CHECK (finalidade IN ('resposta', 'treino')),
    tentativas integer NOT NULL CHECK (tentativas > 0),
    sucessos integer NOT NULL DEFAULT 0 CHECK (sucessos >= 0),
    falhas integer NOT NULL DEFAULT 0 CHECK (falhas >= 0),
    CHECK (sucessos + falhas <= tentativas),
    PRIMARY KEY (academia_id, dia, provedor, finalidade)
);

COMMIT;
