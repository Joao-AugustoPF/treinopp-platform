BEGIN;

ALTER TABLE modelos_treino ADD COLUMN individual boolean NOT NULL DEFAULT false CHECK (NOT individual OR arquivado_em IS NOT NULL);
CREATE UNIQUE INDEX modelos_origem_individual ON modelos_treino(academia_id) WHERE individual;

CREATE TABLE triagens_treino (
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    autor_id bigint NOT NULL,
    versao bigint NOT NULL CHECK (versao > 0),
    modo text NOT NULL CHECK (modo IN ('presencial','link','whatsapp')),
    estado text NOT NULL CHECK (estado IN ('aberta','concluida','recusada','cancelada')),
    idade integer NOT NULL,
    respostas jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(respostas)='object'),
    token_hash bytea UNIQUE,
    conversa_id bigint,
    envio text CHECK (envio IN ('pendente','enviado','falha')),
    iniciada_em timestamptz NOT NULL DEFAULT now(),
    consentida_em timestamptz,
    atualizada_em timestamptz NOT NULL DEFAULT now(),
    expira_em timestamptz NOT NULL,
    treino_id bigint,
    PRIMARY KEY (academia_id,aluno_id),
    FOREIGN KEY (academia_id,aluno_id) REFERENCES alunos(academia_id,id),
    FOREIGN KEY (academia_id,autor_id) REFERENCES vinculos(academia_id,usuario_id),
    FOREIGN KEY (academia_id,conversa_id) REFERENCES wa_conversas(academia_id,id),
    FOREIGN KEY (academia_id,treino_id) REFERENCES treinos(academia_id,id),
    CHECK ((modo='link' AND estado='aberta') = (token_hash IS NOT NULL)),
    CHECK ((modo='whatsapp') = (conversa_id IS NOT NULL)),
    CHECK (treino_id IS NULL OR estado='concluida')
);
CREATE INDEX triagens_envio ON triagens_treino(atualizada_em) WHERE envio='pendente';

CREATE VIEW triagem_canais AS
SELECT c.academia_id,c.aluno_id,c.id AS conversa_id,c.responsavel_id,c.ultima_entrada
FROM wa_conversas c
JOIN wa_situacao_conversas s ON s.academia_id=c.academia_id AND s.conversa_id=c.id
JOIN wa_equipe e ON e.academia_id=c.academia_id AND e.usuario_id=c.responsavel_id
JOIN alunos a ON a.academia_id=c.academia_id AND a.id=c.aluno_id
JOIN LATERAL (
    SELECT autorizado,telefone FROM wa_consentimentos w
    WHERE w.academia_id=c.academia_id AND w.aluno_id=c.aluno_id ORDER BY w.id DESC LIMIT 1
) u ON u.autorizado AND u.telefone=c.telefone
WHERE s.bloqueio IS NULL AND c.estado='aberta' AND (e.admin OR e.treinador_id=a.treinador_id);

COMMIT;
