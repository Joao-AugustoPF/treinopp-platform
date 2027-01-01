-- Escolhe apenas vagas livres de turmas de demonstração sem espera, uma por dia.
-- Quando a agenda original já passou, a própria carga cria horários novos para esta demonstração.
CREATE TEMP TABLE horarios_demo ON COMMIT DROP AS
SELECT dia::date AS dia FROM generate_series(current_date+1,current_date+14,interval '1 day') dia
WHERE extract(isodow FROM dia)<=5 AND to_char(dia,'MM-DD') NOT IN ('01-01','12-25')
ORDER BY dia LIMIT 5;

INSERT INTO aulas(academia_id,treinador_id,nome,tipo,local,inicio,fim,capacidade,status)
SELECT :academia,:treinador,'Mobilidade • Alongamento','outro','Sala Zen',dia+time '16:00',dia+time '16:40',10,'confirmed'
FROM horarios_demo h WHERE NOT EXISTS (SELECT FROM agenda_faixas f
  WHERE f.academia_id=:academia AND f.treinador_id=:treinador
  AND f.periodo && tstzrange(h.dia+time '16:00',h.dia+time '16:40'))
AND NOT EXISTS (SELECT FROM aulas a WHERE a.academia_id=:academia AND a.status<>'cancelled'
  AND a.inicio::date=h.dia AND a.treinador_id=:treinador);

WITH livres AS (
  SELECT a.id,a.inicio FROM aulas a JOIN treinadores t ON (t.academia_id,t.id)=(a.academia_id,a.treinador_id)
  WHERE a.academia_id=:academia AND t.email LIKE 'equipe.%@demo.treinopp.invalid'
    AND a.status<>'cancelled' AND a.inicio BETWEEN now()-interval '20 days' AND now()+interval '14 days'
    AND (a.fim<now() OR a.inicio>=current_date+1)
    AND a.capacidade>(SELECT count(*) FROM reservas r WHERE r.academia_id=:academia AND r.aula_id=a.id AND r.cancelada_em IS NULL)
    AND NOT EXISTS (SELECT FROM espera_aulas e WHERE e.academia_id=:academia AND e.aula_id=a.id AND e.status='aguardando')
    AND NOT EXISTS (SELECT FROM reservas r JOIN aulas b ON b.id=r.aula_id WHERE r.academia_id=:academia
        AND r.aluno_id=:aluno AND b.inicio::date=a.inicio::date)
  FOR UPDATE OF a
), dias AS (
  SELECT DISTINCT ON(inicio::date) id,inicio FROM livres ORDER BY inicio::date,inicio
), escolhidas AS (
  (SELECT * FROM dias WHERE inicio<now() ORDER BY inicio DESC LIMIT 4)
  UNION ALL (SELECT * FROM dias WHERE inicio>now() ORDER BY inicio LIMIT 2)
), agendadas AS (
  INSERT INTO reservas(academia_id,aula_id,aluno_id,solicitante_usuario_id,aluno_informado,chave_idempotencia,criada_em)
  SELECT :academia,id,:aluno,:gestor,true,'demo-aluno-v1-'||id,least(now(),inicio-interval '1 day')
  FROM escolhidas RETURNING id,aula_id
)
INSERT INTO presencas(academia_id,reserva_id,usuario_id,registrada_em)
SELECT :academia,r.id,:gestor,a.inicio FROM agendadas r JOIN escolhidas a ON a.id=r.aula_id WHERE a.inicio<now();

INSERT INTO avaliacoes(academia_id,treinador_id,aluno_id,inicio,fim,local)
SELECT :academia,:treinador,:aluno,dia+time '10:00',dia+time '10:45','Sala de avaliação 2'
FROM horarios_demo h WHERE NOT EXISTS (SELECT FROM agenda_faixas f
    WHERE f.academia_id=:academia AND f.treinador_id=:treinador
    AND f.periodo && tstzrange(h.dia+time '10:00',h.dia+time '10:45'))
  AND NOT EXISTS (SELECT FROM avaliacoes WHERE academia_id=:academia AND aluno_id=:aluno
    AND cancelada_em IS NULL AND inicio>now())
ORDER BY dia DESC LIMIT 1;
