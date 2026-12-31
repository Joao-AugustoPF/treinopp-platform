BEGIN;

CREATE TABLE historico_triagens (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    versao bigint NOT NULL CHECK (versao > 0),
    concluida_em timestamptz NOT NULL,
    consentida_em timestamptz NOT NULL,
    idade integer NOT NULL,
    respostas jsonb NOT NULL CHECK (jsonb_typeof(respostas) = 'object'),
    UNIQUE (academia_id, aluno_id, versao),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id, id)
);
CREATE INDEX historico_triagens_data ON historico_triagens(academia_id, aluno_id, concluida_em DESC, id DESC);

-- Copia somente respostas do roteiro. Credenciais e identificadores de canais ficam fora.
CREATE FUNCTION respostas_historico_triagem(dados jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT AS $$
    SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    FROM jsonb_each(dados)
    WHERE jsonb_typeof(value) = 'string'
      AND (key IN ('consentimento','objetivo','nivel','experiencia','pausa','autonomia','foco',
                   'frequencia','duracao','saude','condicao','dor','restricao','evitar',
                   'equipamentos','formato','barreira','apoio','agenda','extra1','extra2')
           OR key ~ '^(regiao|lado|sensacao|intensidade|momento|confirmar)[1-6]$');
$$;

CREATE FUNCTION guardar_historico_triagem() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.estado = 'concluida' AND NEW.consentida_em IS NOT NULL
       AND NEW.respostas->>'consentimento' = 'sim' THEN
        IF TG_OP = 'INSERT' THEN
            INSERT INTO historico_triagens (academia_id, aluno_id, versao, concluida_em, consentida_em, idade, respostas)
            VALUES (NEW.academia_id, NEW.aluno_id, NEW.versao, NEW.atualizada_em, NEW.consentida_em,
                    NEW.idade, respostas_historico_triagem(NEW.respostas))
            ON CONFLICT (academia_id, aluno_id, versao) DO NOTHING;
        ELSIF OLD.estado IS DISTINCT FROM 'concluida' THEN
            INSERT INTO historico_triagens (academia_id, aluno_id, versao, concluida_em, consentida_em, idade, respostas)
            VALUES (NEW.academia_id, NEW.aluno_id, NEW.versao, NEW.atualizada_em, NEW.consentida_em,
                    NEW.idade, respostas_historico_triagem(NEW.respostas))
            ON CONFLICT (academia_id, aluno_id, versao) DO NOTHING;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER triagens_guardar_historico
AFTER INSERT OR UPDATE ON triagens_treino
FOR EACH ROW EXECUTE FUNCTION guardar_historico_triagem();

INSERT INTO historico_triagens (academia_id, aluno_id, versao, concluida_em, consentida_em, idade, respostas)
SELECT academia_id, aluno_id, versao, atualizada_em, consentida_em, idade, respostas_historico_triagem(respostas)
FROM triagens_treino
WHERE estado = 'concluida' AND consentida_em IS NOT NULL AND respostas->>'consentimento' = 'sim'
ON CONFLICT (academia_id, aluno_id, versao) DO NOTHING;

COMMIT;
