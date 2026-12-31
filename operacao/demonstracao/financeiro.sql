-- Valores em centavos. Os recebimentos são exclusivamente registros manuais.
CREATE TEMP TABLE ofertas ON COMMIT DROP AS
SELECT * FROM (VALUES
  (1,'Livre mensal',14990,1,'Musculação em todos os horários.'),
  (2,'Essencial trimestral',13990,3,'Musculação e duas aulas em grupo por semana.'),
  (3,'Completo semestral',17990,6,'Musculação, aulas em grupo e avaliação física.'),
  (4,'Total anual',15990,12,'Acesso livre às modalidades e revisão periódica da ficha.'),
  (5,'Personal Plus',38990,6,'Acesso completo e dois encontros individuais por semana.')
) t(n,nome,valor,meses,condicoes);

INSERT INTO planos (academia_id,nome,valor_centavos,duracao_meses,condicoes)
SELECT :academia,nome,valor,meses,'[Demo] '||condicoes FROM ofertas ORDER BY n;

-- As quatro últimas matrículas estão encerradas. Duas têm pausa a partir de hoje.
CREATE TEMP TABLE contratos ON COMMIT DROP AS
WITH escolhas AS (
  SELECT n,id,CASE
    WHEN n<=18 THEN 3+(n-1)%3 WHEN n<=21 THEN 2 WHEN n<=26 THEN 1
    WHEN n<=28 THEN 4 ELSE 1 END AS oferta,
    CASE WHEN n<=18 THEN (date_trunc('month',current_date)-interval '3 months')::date+(n*7)%25
         WHEN n<=21 THEN current_date-41
         WHEN n<=24 THEN current_date-22
         WHEN n=25 THEN current_date-2
         WHEN n=26 THEN current_date
         WHEN n<=28 THEN (date_trunc('month',current_date)-interval '2 months')::date+(n-26)*5
         ELSE current_date-50-(n-29)*10 END AS inicio
  FROM participantes WHERE n<=32
)
SELECT a.n,a.id AS aluno,p.id AS plano,a.inicio,p.nome,p.valor_centavos,p.duracao_meses,p.condicoes,
  (a.inicio+make_interval(months=>p.duracao_meses))::date-1 AS fim,
  ARRAY(SELECT (a.inicio+make_interval(months=>i))::date
        FROM generate_series(0,p.duracao_meses-1) i ORDER BY i) AS vencimentos
FROM escolhas a JOIN ofertas o ON o.n=a.oferta
JOIN planos p ON p.academia_id=:academia AND p.nome=o.nome;

INSERT INTO assinaturas (academia_id,aluno_id,plano_id,inicio,fim,nome_plano,valor_centavos,duracao_meses,condicoes,vencimentos_ajustados)
SELECT :academia,aluno,plano,inicio,fim+CASE WHEN n=28 THEN 14 ELSE 0 END,nome,valor_centavos,duracao_meses,condicoes,
  CASE WHEN n=27 THEN vencimentos
       WHEN n=28 THEN ARRAY(SELECT d+14 FROM unnest(vencimentos) d WHERE d>current_date ORDER BY d) END
FROM contratos ORDER BY n;

INSERT INTO movimentos_matricula (academia_id,assinatura_id,autor_id,acao,dia,retorno,fim_anterior,fim,
    vencimentos_antes,detalhe,motivo,revisao,pedido)
SELECT :academia,s.id,:gestor,acao,current_date,retorno,c.fim,s.fim,c.vencimentos,detalhe,motivo,
  'demo-v1-pausa-'||c.n,jsonb_strip_nulls(jsonb_build_object('acao',acao,'motivo',motivo,'retorno',retorno))
FROM contratos c JOIN assinaturas s ON s.academia_id=:academia AND s.aluno_id=c.aluno
JOIN (VALUES
  (27,'trancar',NULL,'Trancamento até reativação manual','[Demo] Viagem sem data de retorno.'),
  (28,'congelar',current_date+14,'Retorno automático','[Demo] Duas semanas de férias.')
) t(n,acao,retorno,detalhe,motivo) USING (n);

INSERT INTO mensalidades (academia_id,assinatura_id,aluno_id,competencia,vencimento,valor_centavos)
SELECT :academia,s.id,c.aluno,date_trunc('month',v)::date,v,c.valor_centavos
FROM contratos c JOIN assinaturas s ON s.academia_id=:academia AND s.aluno_id=c.aluno
CROSS JOIN LATERAL unnest(c.vencimentos) v
WHERE v<=current_date+CASE WHEN c.n IN (27,28) THEN 0 ELSE 35 END
ORDER BY v,c.n;

-- Deixa exemplos em aberto, vencidos e a vencer. Nunca antecipa o caixa.
WITH baixas AS (
  SELECT m.id,a.n,least(now(),m.vencimento+time '09:00'+make_interval(mins=>a.n*12)) AS pagamento,
    a.n=23 AS estorno
  FROM mensalidades m JOIN participantes a ON a.id=m.aluno_id
  WHERE m.academia_id=:academia AND m.vencimento<=current_date
    AND NOT (a.n IN (2,7,14,21,24,26) AND m.vencimento>=current_date-27)
)
INSERT INTO pagamentos (academia_id,mensalidade_id,forma,pago_em,origem,baixado_por,motivo_baixa,
    estornado_em,estornado_por,motivo_estorno)
SELECT :academia,id,CASE WHEN n%4=0 THEN 'dinheiro' ELSE 'pix' END,pagamento,'manual',:gestor,
  '[Demo] Recebimento simulado no balcão.',CASE WHEN estorno THEN pagamento+interval '1 day' END,
  CASE WHEN estorno THEN :gestor END,CASE WHEN estorno THEN '[Demo] Correção de lançamento.' END
FROM baixas ORDER BY pagamento;

INSERT INTO despesas (academia_id,autor_id,chave,data,categoria,descricao,valor_centavos,criada_em)
SELECT :academia,:gestor,'demo-v1-'||mes||'-'||dia,data,categoria,'[Demo] '||item,valor+mes*variacao,
  least(now(),data+time '10:30')
FROM generate_series(0,3) mes
CROSS JOIN (VALUES
  (1,'Estrutura','Aluguel do espaço',98000,0),
  (7,'Consumo','Água e energia',32980,735),
  (13,'Manutenção','Revisão dos equipamentos',24700,1200),
  (21,'Limpeza','Materiais de higiene',14990,950)
) t(dia,categoria,item,valor,variacao)
CROSS JOIN LATERAL (SELECT (date_trunc('month',current_date)-make_interval(months=>mes))::date+dia-1 AS data) d
WHERE data<=current_date;
