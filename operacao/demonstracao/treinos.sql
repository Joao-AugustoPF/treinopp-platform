INSERT INTO equipamentos_treino (academia_id,nome,tipo,imagem)
SELECT :academia,nome,tipo,imagem FROM (VALUES
  ('Halteres de 2 a 20 kg','Halter','halter'),
  ('Banco regulável','Banco','banco'),
  ('Barra olímpica','Barra','barra'),
  ('Kettlebell de 8 kg','Kettlebell','kettlebell'),
  ('Anilhas emborrachadas','Anilha','anilha'),
  ('Estação de cabos','Polia',NULL),
  ('Leg press 45°','Máquina',NULL),
  ('Bola suíça de 65 cm','Bola suíça','bola')
) t(nome,tipo,imagem);

CREATE TEMP TABLE fichas ON COMMIT DROP AS
SELECT * FROM (VALUES
  (1,'Adaptação • Corpo inteiro','Adaptação',3,'Alternar os dias de treino.'),
  (2,'Força A • Peito e ombros','Musculação',2,'Registrar a carga de cada série.'),
  (3,'Força B • Costas e braços','Musculação',2,'Alternar com a ficha A.'),
  (4,'Pernas e glúteos','Musculação',2,'Conferir os ajustes do equipamento com o treinador.'),
  (5,'Circuito funcional','Funcional',3,'Usar o espaço livre da sala funcional.'),
  (6,'Estabilidade e controle','Mobilidade',2,'Usar o colchonete e a bola da sala de mobilidade.')
) t(n,nome,tipo,frequencia,orientacoes);

INSERT INTO modelos_treino (academia_id,nome,tipo,frequencia_semanal,orientacoes,criado_em,atualizado_em)
SELECT :academia,nome,tipo,frequencia,orientacoes,now()-interval '5 months',now()-interval '2 months'
FROM fichas ORDER BY n;

-- As imagens e instruções vêm das fichas MoveKit desta própria academia.
WITH rotinas AS (
  SELECT * FROM (VALUES
    (1,ARRAY[56,89,120,280,255],2,12,45),
    (2,ARRAY[19,109,122,114,74],3,10,75),
    (3,ARRAY[303,191,130,94,107],3,12,60),
    (4,ARRAY[38,184,223,221,106],3,10,90),
    (5,ARRAY[297,298,198,193,174],3,12,45),
    (6,ARRAY[228,255,280,358,380],2,10,45)
  ) r(n,exercicios,series,repeticoes,descanso)
), materiais AS (
  SELECT * FROM (VALUES
    ('Barra',20000,ARRAY[19,38,221,223]),
    ('Halter',4000,ARRAY[89,120,109,122,114,130,94,107,106]),
    ('Polia',10000,ARRAY[74,303,191]),
    ('Máquina',40000,ARRAY[184]),
    ('Kettlebell',8000,ARRAY[298,174]),
    ('Bola suíça',0,ARRAY[380])
  ) t(tipo,peso,exercicios)
)
INSERT INTO modelos_treino_exercicios (academia_id,modelo_id,exercicio_id,posicao,series,repeticoes,
  peso_gramas,descanso_segundos,equipamento_id)
SELECT :academia,m.id,e.id,x.posicao-1,r.series,r.repeticoes,coalesce(mat.peso,0),r.descanso,eq.id
FROM rotinas r JOIN fichas f USING (n)
JOIN modelos_treino m ON m.academia_id=:academia AND m.nome=f.nome
CROSS JOIN LATERAL unnest(r.exercicios) WITH ORDINALITY x(codigo,posicao)
JOIN exercicios e ON e.academia_id=:academia AND e.movekit_id=x.codigo::text AND e.arquivado_em IS NULL
JOIN catalogo_movekit c ON c.id=e.movekit_id
LEFT JOIN materiais mat ON x.codigo=ANY(mat.exercicios)
LEFT JOIN equipamentos_treino eq ON eq.academia_id=:academia AND eq.tipo=mat.tipo;

-- Uma ficha atual por aluno, mais o histórico de doze alunos.
WITH atribuicoes AS (
  SELECT id,n,1+(n-1)%6 AS numero,current_date-18 AS inicio,NULL::timestamptz AS conclusao
  FROM participantes WHERE n<=24
  UNION ALL
  SELECT id,n,1+n%6,current_date-42,current_date-23+time '16:30'
  FROM participantes WHERE n<=12
)
INSERT INTO treinos (academia_id,aluno_id,modelo_id,nome,tipo,frequencia_semanal,orientacoes,
    criado_em,atualizado_em,concluido_em)
SELECT :academia,a.id,m.id,m.nome,m.tipo,m.frequencia_semanal,m.orientacoes,
    a.inicio,coalesce(a.conclusao,a.inicio),a.conclusao
FROM atribuicoes a JOIN fichas f ON f.n=a.numero
JOIN modelos_treino m ON m.academia_id=:academia AND m.nome=f.nome
ORDER BY a.inicio,a.n;

INSERT INTO treino_exercicios (academia_id,treino_id,exercicio_id,nome,descricao,ficha,posicao,
    series,repeticoes,peso_gramas,descanso_segundos,orientacoes,equipamento_id,video_id)
SELECT t.academia_id,t.id,e.id,e.nome,coalesce(e.descricao,''),c.ficha,x.posicao,
    x.series,x.repeticoes,x.peso_gramas,x.descanso_segundos,x.orientacoes,x.equipamento_id,e.video_id
FROM treinos t JOIN modelos_treino_exercicios x ON x.academia_id=t.academia_id AND x.modelo_id=t.modelo_id
JOIN exercicios e ON e.academia_id=x.academia_id AND e.id=x.exercicio_id
JOIN catalogo_movekit c ON c.id=e.movekit_id
WHERE t.academia_id=:academia;

INSERT INTO series_realizadas (academia_id,treino_id,exercicio_id,serie,repeticoes,peso_gramas,realizada_em)
SELECT :academia,t.id,x.exercicio_id,i,x.repeticoes,x.peso_gramas,
    coalesce(t.concluido_em,current_date-1-(a.n%8)+time '16:30')
      -interval '45 minutes'+make_interval(mins=>x.posicao*7+i*2)
FROM treinos t JOIN participantes a ON a.id=t.aluno_id
JOIN treino_exercicios x ON x.academia_id=t.academia_id AND x.treino_id=t.id
CROSS JOIN LATERAL generate_series(1,x.series) i
WHERE t.academia_id=:academia AND (t.concluido_em IS NOT NULL OR (a.n<=20 AND x.posicao<=a.n%4));
