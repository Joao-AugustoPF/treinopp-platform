BEGIN;

-- Uma única decisão para o resumo do app e para as operações protegidas.
-- A regra do espaço só altera o requisito financeiro, nunca o estado do aluno.
CREATE FUNCTION acesso_atividades(unidade bigint, estudante bigint) RETURNS text
LANGUAGE sql STABLE AS $$
  WITH ficha AS (
    SELECT a.status, (now() AT TIME ZONE g.fuso)::date AS hoje,
           coalesce(r.regras->>'acessoAluno','em_dia') AS regra
      FROM alunos a JOIN academias g ON g.id=a.academia_id
      LEFT JOIN regras_matricula r ON r.academia_id=g.id
     WHERE a.academia_id=unidade AND a.id=estudante
  ), vigente AS (
    SELECT s.* FROM assinaturas s, ficha f
     WHERE s.academia_id=unidade AND s.aluno_id=estudante
       AND s.inicio<=f.hoje AND f.hoje<coalesce(s.cancelamento_efetivo,s.fim+1)
       AND NOT EXISTS (SELECT FROM pausas_matricula p
         WHERE p.academia_id=unidade AND p.assinatura_id=s.id)
  )
  SELECT CASE
    WHEN f.status<>'ativo' THEN 'inativo'
    WHEN matricula_suspensa(unidade,estudante) THEN 'suspenso'
    WHEN f.regra='vinculo' THEN 'liberado'
    WHEN s.id IS NULL THEN 'sem_matricula'
    WHEN f.regra='matricula' THEN 'liberado'
    WHEN EXISTS (
      SELECT FROM mensalidades m WHERE m.academia_id=unidade AND m.aluno_id=estudante
        AND m.vencimento<f.hoje AND NOT EXISTS (
          SELECT FROM pagamentos p WHERE p.academia_id=unidade AND p.mensalidade_id=m.id
            AND p.estornado_em IS NULL)
    ) THEN 'em_atraso'
    -- Após troca, transferência e pausa, só o calendário remanescente é exigível.
    -- A competência já emitida pode estar na assinatura anterior do mesmo aluno.
    WHEN EXISTS (
      SELECT FROM (
        SELECT (s.inicio+make_interval(months=>i))::date AS dia
        FROM generate_series(0,s.duracao_meses-1) i WHERE s.vencimentos_ajustados IS NULL
        UNION ALL SELECT unnest(s.vencimentos_ajustados)
      ) v WHERE v.dia BETWEEN s.inicio AND least(f.hoje,s.fim)
        AND NOT EXISTS (SELECT FROM mensalidades m WHERE m.academia_id=unidade
          AND m.aluno_id=estudante AND m.competencia=date_trunc('month',v.dia)::date)
    ) THEN 'sem_mensalidade'
    ELSE 'liberado'
  END FROM ficha f LEFT JOIN vigente s ON true
$$;

COMMIT;
