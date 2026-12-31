-- Apenas a academia original do piloto fechado. Uma nova execução não repõe
-- itens que o gestor editou, removeu ou cancelou depois da demonstração.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '25s';
SET LOCAL TIME ZONE 'America/Sao_Paulo';

-- \gset interrompe se não houver exatamente um resultado. Serializa duas cargas.
SELECT g.id AS academia, u.id AS gestor
FROM academias g
JOIN liberacoes_espacos l ON l.academia_id=g.id AND l.tipo='academia'
JOIN vinculos v ON v.academia_id=g.id AND v.usuario_id=l.usuario_id AND v.ativo
JOIN papeis_do_vinculo p ON p.academia_id=g.id AND p.usuario_id=v.usuario_id AND p.papel='admin'
JOIN usuarios u ON u.id=v.usuario_id AND u.issuer=:'emissor'
WHERE g.nome='TreinOPP Demo' AND g.tipo='academia' AND g.fuso='America/Sao_Paulo'
  AND g.id=(SELECT min(id) FROM academias) AND l.id=(SELECT min(id) FROM liberacoes_espacos)
  AND (SELECT count(*) FROM academias WHERE nome=g.nome)=1
FOR UPDATE OF g
\gset

SELECT EXISTS (SELECT FROM despesas WHERE academia_id=:academia AND chave='demo-v1-0-1') AS aplicada
\gset
\if :aplicada
  COMMIT;
  \echo DEMO_EXISTENTE - nenhuma escrita.
  \quit
\endif

SELECT NOT EXISTS (SELECT FROM vinculos WHERE academia_id=:academia AND usuario_id<>:gestor)
  AND NOT EXISTS (SELECT FROM alunos WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM treinadores WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM planos WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM aulas WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM modelos_treino WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM equipamentos_treino WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM despesas WHERE academia_id=:academia)
  AND NOT EXISTS (SELECT FROM fiscal_configuracoes WHERE academia_id=:academia AND ativa)
  AND NOT EXISTS (SELECT FROM mp_conexoes WHERE academia_id=:academia AND desconectado_em IS NULL)
  AND NOT EXISTS (SELECT FROM wa_canais WHERE academia_id=:academia AND ativo)
  AS livre
\gset
\if :livre
  \ir cadastros.sql
  \ir financeiro.sql
  \ir treinos.sql
  \ir agenda.sql
\else
  DO $$ BEGIN RAISE EXCEPTION 'Demonstração bloqueada por dados ou integrações existentes.'; END $$;
\endif

SELECT (SELECT count(*) FROM alunos WHERE academia_id=:academia AND usuario_id IS NULL) AS alunos,
       (SELECT count(*) FROM treinadores WHERE academia_id=:academia AND usuario_id IS NULL) AS treinadores,
       (SELECT count(*) FROM planos WHERE academia_id=:academia) AS planos,
       (SELECT count(*) FROM assinaturas WHERE academia_id=:academia) AS matriculas,
       (SELECT count(*) FROM pausas_matricula WHERE academia_id=:academia) AS pausas,
       (SELECT count(*) FROM modelos_treino WHERE academia_id=:academia) AS modelos,
       (SELECT count(*) FROM treinos WHERE academia_id=:academia) AS treinos,
       (SELECT count(*) FROM treino_exercicios WHERE academia_id=:academia) AS itens,
       (SELECT count(*) FROM aulas WHERE academia_id=:academia) AS aulas,
       (SELECT count(*) FROM aulas WHERE academia_id=:academia AND inicio>now()) AS proximas,
       (SELECT count(*) FROM reservas WHERE academia_id=:academia) AS reservas,
       (SELECT count(*) FROM presencas WHERE academia_id=:academia) AS presencas,
       (SELECT count(*) FROM espera_aulas WHERE academia_id=:academia) AS espera,
       (SELECT count(*) FROM mensalidades WHERE academia_id=:academia) AS parcelas,
       (SELECT count(*) FROM pagamentos WHERE academia_id=:academia AND estornado_em IS NULL) AS pagas,
       (SELECT count(*) FROM pagamentos WHERE academia_id=:academia AND estornado_em IS NOT NULL) AS estornos,
       (SELECT count(*) FROM despesas WHERE academia_id=:academia) AS despesas
\gset

SELECT :alunos=36 AND :treinadores=5 AND :planos=5 AND :matriculas=32 AND :pausas=2
   AND :modelos=6 AND :treinos=36 AND :itens=180 AND :proximas>=50
   AND :reservas>:presencas AND :presencas>0 AND :espera>0
   AND :parcelas>:pagas AND :pagas>0 AND :estornos=1 AND :despesas>=13
   AND NOT EXISTS (SELECT FROM pagamentos WHERE academia_id=:academia AND origem<>'manual')
   AND NOT EXISTS (SELECT FROM fiscal_notas WHERE academia_id=:academia)
   AND NOT EXISTS (SELECT FROM mp_checkouts WHERE academia_id=:academia)
   AND NOT EXISTS (SELECT FROM wa_automacao_envios WHERE academia_id=:academia)
   AND NOT EXISTS (SELECT FROM convites_alunos WHERE academia_id=:academia) AS consistente
\gset
\if :consistente
  -- Atalhos de apresentação, mesmo quando as sequências do banco têm lacunas.
  SELECT max(id) FILTER (WHERE n=1) AS ativa, max(id) FILTER (WHERE n=27) AS trancada,
         max(id) FILTER (WHERE n=28) AS congelada FROM participantes
  \gset
  COMMIT;
  \echo DEMO_OK alunos=:alunos treinadores=:treinadores planos=:planos matriculas=:matriculas pausas=:pausas
  \echo DEMO_TREINOS modelos=:modelos treinos=:treinos exercicios_nas_fichas=:itens
  \echo DEMO_AGENDA aulas=:aulas proximas=:proximas reservas=:reservas presencas=:presencas espera=:espera
  \echo DEMO_CAIXA mensalidades=:parcelas quitadas=:pagas estornos=:estornos despesas=:despesas
  \echo DEMO_FICHAS ativa=:ativa trancada=:trancada congelada=:congelada
\else
  DO $$ BEGIN RAISE EXCEPTION 'Carga inconsistente. Nenhum dado de demonstração foi gravado.'; END $$;
\endif
