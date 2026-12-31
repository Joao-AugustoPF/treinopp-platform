BEGIN;

CREATE TABLE regras_matricula (
    academia_id bigint PRIMARY KEY REFERENCES academias(id),
    regras jsonb NOT NULL CHECK (jsonb_typeof(regras) = 'object')
);

-- Nulo mantém o calendário mensal original. Uma lista vazia não tem parcelas por emitir.
ALTER TABLE assinaturas ADD COLUMN vencimentos_ajustados date[];

CREATE TABLE movimentos_matricula (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    assinatura_id bigint NOT NULL,
    autor_id bigint NOT NULL,
    registrado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    acao text NOT NULL CHECK (acao IN ('trancar','congelar','reativar','transferir','trocar','receber','iniciar')),
    dia date NOT NULL,
    retorno date,
    retomada date,
    fim_anterior date NOT NULL,
    fim date NOT NULL,
    vencimentos_antes date[],
    detalhe text NOT NULL,
    motivo text NOT NULL CHECK (length(motivo) <= 300),
    revisao text NOT NULL,
    pedido jsonb NOT NULL,
    CHECK ((acao='congelar') = (retorno IS NOT NULL)),
    CHECK (retorno IS NULL OR retorno > dia),
    CHECK (retomada IS NULL OR (acao IN ('congelar','trancar') AND retomada >= dia)),
    FOREIGN KEY (academia_id,assinatura_id) REFERENCES assinaturas(academia_id,id),
    FOREIGN KEY (academia_id,autor_id) REFERENCES vinculos(academia_id,usuario_id),
    UNIQUE (academia_id,assinatura_id,autor_id,revisao)
);

CREATE INDEX movimentos_matricula_historico ON movimentos_matricula(academia_id,assinatura_id,id DESC);

-- A data de retorno já é um dia de acesso e independe da execução de um job.
CREATE VIEW pausas_matricula AS
    SELECT m.* FROM movimentos_matricula m JOIN academias a ON a.id=m.academia_id
    WHERE m.acao IN ('trancar','congelar') AND m.retomada IS NULL
    AND (m.retorno IS NULL OR m.retorno > (now() AT TIME ZONE a.fuso)::date);

CREATE FUNCTION matricula_suspensa(unidade bigint, aluno bigint) RETURNS boolean
LANGUAGE sql STABLE AS $$
    SELECT EXISTS (
        SELECT 1 FROM assinaturas s JOIN academias a ON a.id=s.academia_id
        WHERE s.academia_id=unidade AND s.aluno_id=aluno
          AND s.inicio <= (now() AT TIME ZONE a.fuso)::date
          AND (EXISTS (SELECT 1 FROM pausas_matricula p WHERE (p.academia_id,p.assinatura_id)=(s.academia_id,s.id))
            OR EXISTS (SELECT 1 FROM movimentos_matricula m WHERE (m.academia_id,m.assinatura_id)=(s.academia_id,s.id)
              AND m.acao='transferir'))
          AND NOT EXISTS (SELECT 1 FROM assinaturas atual WHERE atual.academia_id=unidade AND atual.aluno_id=aluno
              AND (now() AT TIME ZONE a.fuso)::date BETWEEN atual.inicio AND coalesce(atual.cancelamento_efetivo-1,atual.fim)
              AND NOT EXISTS (SELECT 1 FROM pausas_matricula p WHERE (p.academia_id,p.assinatura_id)=(atual.academia_id,atual.id)))
    )
$$;

COMMIT;
