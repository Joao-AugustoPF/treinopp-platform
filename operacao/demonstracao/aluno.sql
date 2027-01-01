\ir alvo.sql

-- O alvo trava a academia e exige o administrador original. A conta da loja
-- deve continuar exclusivamente como aluno, sem acesso ao painel ou aos demais espaços.
SELECT a.id AS aluno, a.usuario_id AS titular, a.treinador_id AS treinador
FROM alunos a
JOIN usuarios u ON u.id=a.usuario_id AND u.issuer=:'emissor'
JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
JOIN treinadores t ON (t.academia_id,t.id)=(a.academia_id,a.treinador_id)
WHERE :'aplicada'::boolean AND a.academia_id=:academia AND a.status='ativo'
  AND a.email='revisao.ios@demo.treinopp.invalid' AND a.nome='Alex Revisão'
  AND t.email='equipe.2@demo.treinopp.invalid' AND t.status='ativo'
  AND (SELECT count(*) FROM vinculos WHERE usuario_id=u.id)=1
  AND (SELECT count(*) FROM vinculos WHERE academia_id=:academia)=2
  AND (SELECT array_agg(papel::text) FROM papeis_do_vinculo WHERE usuario_id=u.id)=ARRAY['aluno']
  AND NOT EXISTS (SELECT FROM liberacoes_espacos WHERE usuario_id=u.id)
  AND NOT EXISTS (SELECT FROM wa_canais WHERE academia_id=:academia AND ativo)
  AND NOT EXISTS (SELECT FROM mp_conexoes WHERE academia_id=:academia AND desconectado_em IS NULL)
  AND NOT EXISTS (SELECT FROM fiscal_configuracoes WHERE academia_id=:academia AND ativa)
FOR UPDATE OF a,v
\gset

SELECT EXISTS (SELECT FROM comunicados WHERE academia_id=:academia AND autor_id=:gestor
    AND chave='demo-aluno-v1') AS concluida
\gset
\if :concluida
  COMMIT;
  \echo ALUNO_DEMO_EXISTENTE
  \quit
\endif

-- Não tocar em outra matrícula nem regularizar cobranças preexistentes.
SELECT id AS plano FROM planos WHERE academia_id=:academia AND nome='Total anual' AND ativo
  AND valor_centavos=15990 AND duracao_meses=12 AND condicoes LIKE '[Demo] %'
  AND NOT EXISTS (SELECT FROM assinaturas WHERE academia_id=:academia AND aluno_id=:aluno)
  AND NOT EXISTS (SELECT FROM mensalidades WHERE academia_id=:academia AND aluno_id=:aluno)
FOR SHARE
\gset

INSERT INTO assinaturas(academia_id,aluno_id,plano_id,nome_plano,valor_centavos,duracao_meses,condicoes,inicio,fim)
SELECT :academia,:aluno,id,nome,valor_centavos,duracao_meses,condicoes,dia,(dia+interval '1 year')::date-1
FROM planos CROSS JOIN (SELECT (date_trunc('month',current_date)-interval '3 months')::date AS dia) d
WHERE academia_id=:academia AND id=:plano
RETURNING id AS matricula
\gset

WITH parcelas AS (
  INSERT INTO mensalidades(academia_id,aluno_id,assinatura_id,competencia,vencimento,valor_centavos)
  SELECT :academia,:aluno,:matricula,dia,dia,valor_centavos
  FROM assinaturas s CROSS JOIN LATERAL generate_series(s.inicio,current_date,interval '1 month') dia
  WHERE s.academia_id=:academia AND s.id=:matricula
  RETURNING id,vencimento
)
INSERT INTO pagamentos(academia_id,mensalidade_id,origem,forma,baixado_por,motivo_baixa,pago_em)
SELECT :academia,id,'manual','pix',:gestor,'[Demo] Pagamento fictício, sem transação externa.',
       least(now(),vencimento+time '08:30') FROM parcelas;

-- A importação de exemplo fica atribuída ao gestor, sem criar contas de profissionais.
WITH fichas AS (
  INSERT INTO avaliacoes_fisicas(academia_id,aluno_id,autor_usuario_id,data,observacoes)
  SELECT :academia,:aluno,:gestor,(current_date-dias)+time '10:00','[Demo] Avaliação periódica'
  FROM (VALUES (80),(61),(44),(28),(14),(2)) d(dias)
  RETURNING id,data
)
INSERT INTO metricas_fisicas(academia_id,aluno_id,autor_usuario_id,avaliacao_id,tipo,valor,unidade,registrado_em)
SELECT :academia,:aluno,:gestor,f.id,m.tipo,m.valor,m.unidade,f.data
FROM fichas f JOIN (VALUES
  (80,82.4,22.5,91.0,34.2),(61,81.8,22.0,90.0,34.4),(44,81.2,21.4,89.5,34.6),
  (28,81.4,21.0,89.0,34.8),(14,80.5,20.4,88.0,35.0),(2,80.1,19.9,87.5,35.2)
) d(dias,peso,gordura,cintura,braco) ON f.data::date=current_date-d.dias
CROSS JOIN LATERAL (VALUES ('weight',peso,'kg'),('body_fat_pct',gordura,'%'),
 ('waist_circ',cintura,'cm'),('arm_circ',braco,'cm')) m(tipo,valor,unidade);

\ir aluno-agenda.sql
\ir aluno-treinos.sql

-- Avisos já lidos e restritos ao destinatário. Nenhuma entrega push.
WITH mensagens AS (
  INSERT INTO comunicados(academia_id,autor_id,chave,titulo,mensagem,tipo,criado_em)
  SELECT :academia,:gestor,chave,titulo,texto,tipo,now()-make_interval(days=>dias)
  FROM (VALUES
    ('demo-aluno-v1',5,'Boas-vindas à TreinOPP Demo','Confira os horários disponíveis na Agenda.','info'),
    ('demo-aluno-avaliacao-v1',1,'Avaliação disponível','Veja as novas medidas na aba Progresso.','success')
  ) d(chave,dias,titulo,texto,tipo)
  RETURNING *
)
INSERT INTO avisos(academia_id,usuario_id,origem,referencia,comunicado_id,titulo,mensagem,tipo,criado_em,lido_em)
SELECT :academia,:titular,'manual',id,id,titulo,mensagem,tipo,criado_em,criado_em+interval '30 minutes' FROM mensagens;

SELECT (SELECT count(*) FROM pagamentos p JOIN mensalidades m ON m.id=p.mensalidade_id AND m.academia_id=p.academia_id
          WHERE m.academia_id=:academia AND m.assinatura_id=:matricula AND p.estornado_em IS NULL) AS pagas,
       (SELECT count(*) FROM metricas_fisicas WHERE academia_id=:academia AND aluno_id=:aluno) AS medidas,
       (SELECT count(*) FROM reservas WHERE academia_id=:academia AND aluno_id=:aluno AND cancelada_em IS NULL) AS reservas,
       (SELECT count(*) FROM treinos WHERE academia_id=:academia AND aluno_id=:aluno) AS treinos
\gset
SELECT :pagas=4 AND :medidas>=24 AND :reservas>=2 AND :treinos>=15
  AND NOT EXISTS (SELECT FROM fiscal_notas WHERE academia_id=:academia AND aluno_id=:aluno) AS consistente
\gset
\if :consistente
  COMMIT;
  \echo ALUNO_DEMO_OK pagamentos=:pagas medidas=:medidas reservas=:reservas treinos=:treinos
\else
  DO $$ BEGIN RAISE EXCEPTION 'Cenário do aluno incompleto.'; END $$;
\endif
