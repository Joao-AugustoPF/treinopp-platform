BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE modelos_treino (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL REFERENCES academias(id),
    nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 160),
    UNIQUE (academia_id, id)
);
CREATE TABLE modelos_treino_exercicios (
    academia_id bigint NOT NULL,
    modelo_id bigint NOT NULL,
    exercicio_id bigint NOT NULL,
    posicao integer NOT NULL CHECK (posicao >= 0),
    series integer NOT NULL CHECK (series BETWEEN 1 AND 100),
    repeticoes integer NOT NULL CHECK (repeticoes BETWEEN 1 AND 1000),
    peso_gramas integer NOT NULL CHECK (peso_gramas BETWEEN 0 AND 2000000),
    PRIMARY KEY (academia_id, modelo_id, exercicio_id),
    UNIQUE (academia_id, modelo_id, posicao),
    FOREIGN KEY (academia_id, modelo_id) REFERENCES modelos_treino(academia_id, id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id, exercicio_id) REFERENCES exercicios(academia_id, id)
);
CREATE TABLE treinos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    modelo_id bigint NOT NULL,
    nome text NOT NULL,
    criado_em timestamptz NOT NULL DEFAULT now(),
    UNIQUE (academia_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id),
    FOREIGN KEY (academia_id, modelo_id) REFERENCES modelos_treino(academia_id, id)
);
CREATE INDEX treinos_aluno ON treinos(academia_id, aluno_id, id);
CREATE TABLE treino_exercicios (
    academia_id bigint NOT NULL,
    treino_id bigint NOT NULL,
    exercicio_id bigint NOT NULL,
    nome text NOT NULL,
    posicao integer NOT NULL CHECK (posicao >= 0),
    series integer NOT NULL CHECK (series BETWEEN 1 AND 100),
    repeticoes integer NOT NULL CHECK (repeticoes BETWEEN 1 AND 1000),
    peso_gramas integer NOT NULL CHECK (peso_gramas BETWEEN 0 AND 2000000),
    PRIMARY KEY (academia_id, treino_id, exercicio_id),
    UNIQUE (academia_id, treino_id, posicao),
    FOREIGN KEY (academia_id, treino_id) REFERENCES treinos(academia_id, id),
    FOREIGN KEY (academia_id, exercicio_id) REFERENCES exercicios(academia_id, id)
);
CREATE TABLE series_realizadas (
    id bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
    academia_id bigint NOT NULL,
    treino_id bigint NOT NULL,
    exercicio_id bigint NOT NULL,
    serie integer NOT NULL CHECK (serie BETWEEN 1 AND 100),
    repeticoes integer NOT NULL CHECK (repeticoes BETWEEN 1 AND 1000),
    peso_gramas integer NOT NULL CHECK (peso_gramas BETWEEN 0 AND 2000000),
    realizada_em timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (academia_id, treino_id, exercicio_id, serie),
    FOREIGN KEY (academia_id, treino_id, exercicio_id)
        REFERENCES treino_exercicios(academia_id, treino_id, exercicio_id)
);
CREATE TABLE avaliacoes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    treinador_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    inicio timestamptz NOT NULL,
    fim timestamptz NOT NULL CHECK (fim > inicio),
    local text NOT NULL CHECK (length(btrim(local)) BETWEEN 1 AND 160),
    cancelada_em timestamptz,
    FOREIGN KEY (academia_id, treinador_id) REFERENCES treinadores(academia_id, id),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id),
    EXCLUDE USING gist (academia_id WITH =, treinador_id WITH =, tstzrange(inicio, fim, '[)') WITH &&)
        WHERE (cancelada_em IS NULL)
);
CREATE INDEX avaliacoes_aluno ON avaliacoes(academia_id, aluno_id, inicio, id);
COMMIT;
