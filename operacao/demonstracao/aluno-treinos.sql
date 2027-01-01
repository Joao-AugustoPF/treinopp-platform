-- O treino original e qualquer série já iniciada pelo titular são preservados.
CREATE TEMP TABLE fichas_aluno ON COMMIT DROP AS
WITH rotinas AS (
  SELECT * FROM (VALUES
    (0,'Força A • Peito e ombros'),(1,'Força B • Costas e braços'),
    (2,'Pernas e glúteos'),(3,'Estabilidade e controle')
  ) d(n,nome)
), atribuicoes AS (
  SELECT i%4 AS n,current_date-(i*2+1)+time '08:00' AS fim FROM generate_series(0,11) i
  UNION ALL SELECT 0,NULL::timestamp
  UNION ALL SELECT 1,NULL::timestamp
), fichas AS (
  INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome,tipo,frequencia_semanal,orientacoes,
      criado_em,atualizado_em,concluido_em)
  SELECT :academia,:aluno,m.id,m.nome,m.tipo,m.frequencia_semanal,m.orientacoes,
      coalesce(a.fim-interval '1 day',now()-interval '2 days'),coalesce(a.fim,now()),a.fim
  FROM atribuicoes a JOIN rotinas r USING(n)
  JOIN modelos_treino m ON m.academia_id=:academia AND m.nome=r.nome AND m.arquivado_em IS NULL
  ORDER BY a.fim,a.n
  RETURNING id,modelo_id,concluido_em
)
SELECT * FROM fichas;

INSERT INTO treino_exercicios(academia_id,treino_id,exercicio_id,nome,descricao,ficha,posicao,
    series,repeticoes,peso_gramas,descanso_segundos,orientacoes,equipamento_id,video_id)
SELECT :academia,t.id,e.id,e.nome,coalesce(e.descricao,''),c.ficha,x.posicao,
    x.series,x.repeticoes,x.peso_gramas,x.descanso_segundos,x.orientacoes,x.equipamento_id,e.video_id
FROM fichas_aluno t JOIN modelos_treino_exercicios x ON x.academia_id=:academia AND x.modelo_id=t.modelo_id
JOIN exercicios e ON e.academia_id=:academia AND e.id=x.exercicio_id AND e.arquivado_em IS NULL
JOIN catalogo_movekit c ON c.id=e.movekit_id;

SELECT count(*)=14 AND bool_and((SELECT count(*) FROM treino_exercicios x
  WHERE x.academia_id=:academia AND x.treino_id=f.id)=5) AS completas FROM fichas_aluno f
\gset
\if :completas
\else
  DO $$ BEGIN RAISE EXCEPTION 'Modelos de demonstração incompletos.'; END $$;
\endif

INSERT INTO series_realizadas(academia_id,treino_id,exercicio_id,serie,repeticoes,peso_gramas,realizada_em)
SELECT :academia,t.id,x.exercicio_id,i,x.repeticoes,x.peso_gramas,
    t.concluido_em-interval '50 minutes'+make_interval(mins=>x.posicao*7+i*2)
FROM fichas_aluno t JOIN treino_exercicios x ON x.academia_id=:academia AND x.treino_id=t.id
CROSS JOIN LATERAL generate_series(1,x.series) i
WHERE t.concluido_em IS NOT NULL;

-- Materializa avisos lidos antes do serviço de push observar os novos treinos.
INSERT INTO avisos(academia_id,usuario_id,origem,referencia,titulo,mensagem,tipo,criado_em,lido_em)
SELECT :academia,:titular,'treino',id,'Treino disponível','Há um treino atribuído.','info',
       now()-interval '2 days',now()-interval '1 day' FROM fichas_aluno WHERE concluido_em IS NULL;
