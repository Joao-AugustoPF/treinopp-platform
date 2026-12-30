BEGIN;
CREATE TABLE acompanhamentos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    autor_id bigint NOT NULL,
    texto text NOT NULL CHECK (length(btrim(texto)) BETWEEN 1 AND 2000),
    retorno_em date,
    chave text NOT NULL CHECK (length(chave) BETWEEN 1 AND 128),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id, autor_id, chave),
    FOREIGN KEY (academia_id, aluno_id) REFERENCES alunos(academia_id,id),
    FOREIGN KEY (academia_id, autor_id) REFERENCES vinculos(academia_id,usuario_id)
);
CREATE INDEX acompanhamentos_aluno ON acompanhamentos(academia_id,aluno_id,criado_em DESC,id DESC);
CREATE VIEW atividade_alunos AS
SELECT a.academia_id, a.id AS aluno_id, x.ultima_atividade,
    ((CURRENT_TIMESTAMP AT TIME ZONE g.fuso)::date -
     (COALESCE(x.ultima_atividade,a.criado_em) AT TIME ZONE g.fuso)::date) AS dias_sem_atividade
FROM alunos a JOIN academias g ON g.id=a.academia_id
LEFT JOIN (
    SELECT academia_id, aluno_id, max(data) AS ultima_atividade FROM (
        SELECT t.academia_id,t.aluno_id,s.realizada_em AS data
        FROM series_realizadas s JOIN treinos t ON (t.academia_id,t.id)=(s.academia_id,s.treino_id)
        UNION ALL
        SELECT r.academia_id,r.aluno_id,p.registrada_em AS data
        FROM presencas p JOIN reservas r ON (r.academia_id,r.id)=(p.academia_id,p.reserva_id)
    ) atividades GROUP BY academia_id,aluno_id
) x ON (x.academia_id,x.aluno_id)=(a.academia_id,a.id);
COMMIT;
