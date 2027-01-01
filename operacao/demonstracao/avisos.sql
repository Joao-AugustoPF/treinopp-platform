\ir alvo-aluno.sql

SELECT id AS historico FROM comunicados
WHERE academia_id=:academia AND autor_id=:gestor AND chave='demo-aluno-v1'
\gset

-- Uma chave por aviso preserva leituras e exclusões, inclusive na repetição do ensaio.
WITH mensagens AS (
  INSERT INTO comunicados(academia_id,autor_id,chave,titulo,mensagem,tipo,criado_em)
  SELECT :academia,:gestor,chave,titulo,texto,tipo,now()-make_interval(mins=>minutos)
  FROM (VALUES
    ('demo-inbox-treino-v1',4,'Seu próximo treino','Veja os exercícios e as séries na aba Treinos.','info'),
    ('demo-inbox-evolucao-v1',48,'Seu progresso em números','Compare suas avaliações e medidas em Progresso.','success'),
    ('demo-inbox-agenda-v1',125,'Organize a semana','Confira suas reservas na Agenda.','info')
  ) d(chave,minutos,titulo,texto,tipo)
  ON CONFLICT(academia_id,autor_id,chave) DO NOTHING
  RETURNING *
), novos AS (
  INSERT INTO avisos(academia_id,usuario_id,origem,referencia,comunicado_id,titulo,mensagem,tipo,criado_em)
  SELECT :academia,:titular,'manual',id,id,titulo,mensagem,tipo,criado_em FROM mensagens
  RETURNING *
), suprimidos AS (
  INSERT INTO entregas_avisos(aviso_id,dispositivo_id,geracao,estado)
  SELECT n.id,d.id,d.geracao,'suprimido' FROM novos n
  JOIN dispositivos_avisos d ON (d.academia_id,d.usuario_id)=(n.academia_id,n.usuario_id)
)
SELECT count(*) AS quantidade FROM novos
\gset
COMMIT;
\echo AVISOS_DEMO_OK novos=:quantidade
