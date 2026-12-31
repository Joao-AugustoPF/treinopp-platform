-- Quatro semanas à frente e duas de histórico, no fuso da academia.
WITH horarios AS (
  SELECT * FROM (VALUES
    (1,'Yoga • Despertar','yoga','Sala Zen',time '07:00',50,10),
    (2,'Mobilidade express','outro','Estúdio 1',time '12:15',35,8),
    (3,'Circuito funcional','funcional','Arena Funcional',time '18:30',50,12),
    (4,'Força em grupo','outro','Estúdio 1',time '20:00',45,6)
  ) h(n,nome,tipo,local,hora,minutos,capacidade)
)
INSERT INTO aulas (academia_id,treinador_id,nome,tipo,local,inicio,fim,capacidade,status,criado_em,atualizado_em)
SELECT :academia,t.id,h.nome,h.tipo,h.local,dia+h.hora,dia+h.hora+make_interval(mins=>h.minutos),
    h.capacidade,CASE WHEN dia<=current_date+2 THEN 'confirmed' ELSE 'scheduled' END,
    least(dia-10,current_date-2),least(dia-1,current_date)
FROM generate_series(-14,28) i
CROSS JOIN LATERAL (SELECT current_date+i AS dia) d
CROSS JOIN horarios h JOIN tecnicos t ON t.n=h.n
WHERE extract(isodow FROM dia)<=CASE WHEN h.n<=2 THEN 6 ELSE 5 END
  AND to_char(dia,'MM-DD') NOT IN ('01-01','12-25')
  AND (h.n<>2 OR extract(isodow FROM dia)%2=0)
ORDER BY dia,h.hora;

-- Cada grupo começa em um aluno diferente. Só há espera para turmas lotadas.
CREATE TEMP VIEW turmas_aula AS
SELECT a.id,a.inicio,a.fim,a.capacidade,ordem*5 AS deslocamento,
  CASE WHEN ordem%5=0 AND inicio<now()+interval '10 days' THEN capacidade
       WHEN inicio>now()+interval '12 days' THEN 1+ordem%3
       ELSE 3+ordem%(capacidade-3) END AS vagas_usadas
FROM (SELECT *,row_number() OVER (ORDER BY inicio) AS ordem FROM aulas WHERE academia_id=:academia) a;

INSERT INTO reservas (academia_id,aula_id,aluno_id,solicitante_usuario_id,aluno_informado,chave_idempotencia,criada_em)
SELECT :academia,t.id,a.id,:gestor,true,'demo-v1-'||t.id||'-'||a.n,
    least(t.inicio-interval '1 day',now())-make_interval(mins=>a.n*6)
FROM turmas_aula t CROSS JOIN LATERAL generate_series(0,t.vagas_usadas-1) i
JOIN participantes a ON a.n=1+(t.deslocamento+i)%18;

INSERT INTO presencas (academia_id,reserva_id,usuario_id,registrada_em)
SELECT :academia,r.id,:gestor,t.inicio+make_interval(mins=>a.n%9)
FROM reservas r JOIN turmas_aula t ON t.id=r.aula_id JOIN participantes a ON a.id=r.aluno_id
WHERE r.academia_id=:academia AND t.fim<=now() AND (a.n+t.deslocamento)%9<>0;

INSERT INTO espera_aulas (academia_id,aula_id,aluno_id,criada_em)
SELECT :academia,t.id,a.id,now()-interval '2 minutes'
FROM turmas_aula t JOIN participantes a ON a.n=1+(t.deslocamento+t.vagas_usadas)%18
WHERE t.vagas_usadas=t.capacidade AND t.inicio>now();

INSERT INTO disponibilidade_semanal (academia_id,treinador_id,dia_semana,inicio_minuto,fim_minuto,duracao_minutos,intervalo_minutos,local)
SELECT :academia,id,dia,600,720,45,15,'Sala de avaliação '||n
FROM tecnicos CROSS JOIN generate_series(1,5) dia WHERE n<=4;

WITH dias AS (
  SELECT current_date+i AS dia,row_number() OVER (ORDER BY i) AS n FROM generate_series(1,14) i
  WHERE extract(isodow FROM current_date+i)<=5 AND to_char(current_date+i,'MM-DD') NOT IN ('01-01','12-25')
)
INSERT INTO avaliacoes (academia_id,treinador_id,aluno_id,inicio,fim,local)
SELECT :academia,a.treinador_id,a.id,d.dia+time '10:00',d.dia+time '10:45','Sala de avaliação '||t.n
FROM dias d JOIN participantes a ON a.n=d.n JOIN tecnicos t ON t.id=a.treinador_id;
