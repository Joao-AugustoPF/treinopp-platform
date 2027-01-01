\ir alvo-aluno.sql
\set perfis 'https://perfis.demo.treinopp.invalid'

-- Uma única transação. Os perfis do mural não são contas no provedor de login.
-- Mesmo que uma publicação seja apagada ou um aviso seja lido, não recriar na repetição.
SELECT count(*)=0 AS primeira, count(*)=6 AND count(v.usuario_id)=6 AS carregada
FROM usuarios u LEFT JOIN vinculos v ON v.usuario_id=u.id AND v.academia_id=:academia
WHERE u.issuer=:'perfis'
\gset
\if :carregada
  ROLLBACK;
  \echo COMUNIDADE_DEMO_EXISTENTE
  \quit
\endif
\if :primeira
\else
  DO $$ BEGIN RAISE EXCEPTION 'Conjunto de perfis inesperado.'; END $$;
\endif

SELECT id AS historico FROM comunicados
WHERE academia_id=:academia AND autor_id=:gestor AND chave='demo-aluno-v1'
\gset
SELECT t.nome||' · '||count(DISTINCT s.exercicio_id)||' exercícios · '||count(*)||' séries' AS treino
FROM treinos t JOIN series_realizadas s ON (s.academia_id,s.treino_id)=(t.academia_id,t.id)
WHERE t.academia_id=:academia AND t.aluno_id=:aluno AND t.concluido_em IS NOT NULL
  AND t.nome='Força A • Peito e ombros'
GROUP BY t.id ORDER BY t.concluido_em DESC LIMIT 1
\gset

-- Só os seis retratos originais da carga. Não vincular contas a fichas nem expor fotos de cadastro.
CREATE TEMP TABLE participantes ON COMMIT DROP AS
SELECT n,a.nome,f.conteudo,f.tipo,'demo-comunidade-'||gen_random_uuid()||'-'||gen_random_uuid() AS chave
FROM generate_series(1,6) n JOIN alunos a ON a.email='aluno.'||n||'@demo.treinopp.invalid'
JOIN arquivos_privados f ON f.academia_id=a.academia_id AND f.id=a.foto_id
WHERE a.academia_id=:academia AND a.usuario_id IS NULL AND a.status='ativo'
  AND f.usuario_id=:gestor AND f.chave LIKE 'demo-v1-midia-%' AND f.tipo='image/jpeg'
FOR UPDATE OF a;
SELECT count(*)=6 AND count(DISTINCT n)=6 AS completos FROM participantes
\gset
\if :completos
\else
  DO $$ BEGIN RAISE EXCEPTION 'Retratos da demonstração incompletos.'; END $$;
\endif

INSERT INTO usuarios(issuer,subject)
SELECT :'perfis','demo-comunidade-'||n FROM participantes;
CREATE TEMP TABLE autores(n integer PRIMARY KEY,usuario_id bigint UNIQUE NOT NULL) ON COMMIT DROP;
INSERT INTO autores SELECT n,id FROM participantes JOIN usuarios ON subject='demo-comunidade-'||n AND issuer=:'perfis';
INSERT INTO vinculos(academia_id,usuario_id) SELECT :academia,usuario_id FROM autores;
INSERT INTO papeis_do_vinculo(academia_id,usuario_id,papel) SELECT :academia,usuario_id,'aluno' FROM autores;
INSERT INTO arquivos_privados(academia_id,usuario_id,chave,tipo,conteudo)
SELECT :academia,usuario_id,chave,tipo,conteudo FROM participantes JOIN autores USING(n);
INSERT INTO perfis_sociais(academia_id,usuario_id,nome,foto_id)
SELECT :academia,f.usuario_id,p.nome,f.id FROM participantes p JOIN arquivos_privados f USING(chave)
WHERE f.academia_id=:academia;
INSERT INTO autores VALUES (0,:titular);

CREATE TEMP TABLE fotos(arquivo text PRIMARY KEY,dados text NOT NULL) ON COMMIT DROP;
\copy fotos FROM PROGRAM 'sh /demo/ler-comunidade.sh'
CREATE TEMP TABLE posts ON COMMIT DROP AS
SELECT d.*,a.usuario_id,'demo-comunidade-'||gen_random_uuid()||'-'||gen_random_uuid() AS chave
FROM (VALUES
  (1,1,'destaque-academia.webp',45,'Primeiro circuito do ano! Quem vem na próxima turma?'),
  (2,0,'aluno.webp',120,:'treino'||E'\nHoje consegui terminar todas as séries!'),
  (3,2,'treino.jpg',1500,'Fechei dezembro com um treino curto. Valeu pela parceria, turma!'),
  (4,3,'academia.webp',1900,'A sala de pesos às seis da manhã. Mais alguém do time que acorda cedo?'),
  (5,4,'treinador.webp',3200,'Costas e braços hoje. A remada no final foi o maior desafio.')
) d(post,n,arquivo,minutos,legenda) JOIN autores a USING(n);
INSERT INTO arquivos_privados(academia_id,usuario_id,chave,tipo,conteudo)
SELECT :academia,p.usuario_id,p.chave,CASE WHEN arquivo='treino.jpg' THEN 'image/jpeg' ELSE 'image/webp' END,
  decode(f.dados,'base64') FROM posts p JOIN fotos f USING(arquivo);
INSERT INTO publicacoes_sociais(academia_id,autor_usuario_id,conteudo,midia_id,notificar,criado_em,atualizado_em)
SELECT :academia,p.usuario_id,p.legenda,f.id,false,now()-make_interval(mins=>p.minutos),now()-make_interval(mins=>p.minutos)
FROM posts p JOIN arquivos_privados f USING(chave) WHERE f.academia_id=:academia ORDER BY p.post DESC;

CREATE TEMP TABLE mural ON COMMIT DROP AS
SELECT d.post,p.id,p.criado_em,p.autor_usuario_id FROM posts d JOIN arquivos_privados f USING(chave)
JOIN publicacoes_sociais p ON p.academia_id=f.academia_id AND p.midia_id=f.id WHERE f.academia_id=:academia
UNION ALL
SELECT d.post,p.id,p.criado_em,p.autor_usuario_id FROM publicacoes_sociais p JOIN (VALUES
  (6,'[Demo] Circuito funcional na Arena.%'),(7,'[Demo] Yoga às 7h na Sala Zen.%'),(8,'[Demo] Força em grupo no Estúdio 1.%')
) d(post,prefixo) ON p.conteudo LIKE d.prefixo
JOIN arquivos_privados f ON f.academia_id=p.academia_id AND p.midia_id=f.id
WHERE p.academia_id=:academia AND p.autor_usuario_id=:gestor AND f.chave LIKE 'demo-v1-midia-%';

INSERT INTO curtidas_sociais(academia_id,publicacao_id,usuario_id)
SELECT :academia,m.id,a.usuario_id FROM mural m JOIN (VALUES
  (1,ARRAY[0,2,3,4,5,6]),(2,ARRAY[2,3,5,6]),(3,ARRAY[1,4,6]),(4,ARRAY[0,1,2,5,6]),
  (5,ARRAY[1,2,3,5]),(6,ARRAY[1,3,5]),(7,ARRAY[2,4,6]),(8,ARRAY[3,4])
) d(post,atores) USING(post) JOIN autores a ON a.n=ANY(d.atores)
WHERE a.usuario_id<>m.autor_usuario_id;

INSERT INTO comentarios_sociais(academia_id,publicacao_id,usuario_id,chave,conteudo,criado_em)
SELECT :academia,m.id,a.usuario_id,'demo-comunidade-'||d.seq,d.texto,m.criado_em+make_interval(mins=>d.minutos)
FROM mural m JOIN (VALUES
  (1,1,2,4,'Mandou bem demais, Ana! 👏'),
  (2,1,4,10,'Tem turma no sábado de manhã?'),
  (3,1,1,18,'Bora! A gente se encontra na Arena.'),
  (4,1,3,37,'Eu vou! Guarda uma corda pra mim 😅'),
  (5,2,1,24,'Mandou bem, Alex!'),
  (6,2,6,46,'Também fechei as séries hoje. Valeu pela companhia!'),
  (7,2,0,65,'Amanhã tem mais!'),
  (8,2,3,117,'Boa, Alex! Amanhã a gente treina junto?'),
  (9,3,5,8,'Também fiz um treino rápido antes de viajar.'),
  (10,3,2,22,'Semana que vem voltamos ao horário de sempre!'),
  (11,4,1,5,'Eu! Treino cedo e já vou direto pro trabalho.'),
  (12,4,0,23,'Amanhã estarei lá às seis também.'),
  (13,4,3,31,'Fechado, Alex!'),
  (14,5,5,9,'A remada é a minha favorita.'),
  (15,5,4,21,'Na próxima a gente faz em dupla.'),
  (16,6,1,10,'Já reservei minha vaga!'),
  (17,6,5,25,'Nos vemos na Arena.'),
  (18,7,2,32,'Essa turma de manhã é ótima.'),
  (19,8,4,8,'Vou levar minha toalha e a garrafinha.')
) d(seq,post,n,minutos,texto) USING(post)
JOIN autores a USING(n) ORDER BY m.criado_em+make_interval(mins=>d.minutos);

-- Dois itens na caixa do Alex. Nenhuma notificação geral, nem envio aos aparelhos.
WITH novos AS (
  INSERT INTO avisos(academia_id,usuario_id,origem,referencia,titulo,mensagem,tipo,criado_em)
  SELECT :academia,:titular,i.origem,i.referencia,i.titulo,'Confira sua publicação na comunidade.','info',
    now()-make_interval(mins=>CASE WHEN a.n=2 THEN 14 ELSE 3 END)
  FROM interacoes_avisos i JOIN mural m ON i.publicacao_id=m.id AND m.post=2
  JOIN autores a ON i.ator_id=a.usuario_id
  WHERE i.academia_id=:academia AND i.usuario_id=:titular
    AND ((a.n=2 AND i.origem LIKE 'curtida:%') OR (a.n=3 AND i.origem='comentario'))
  RETURNING *
), suprimidos AS (
  INSERT INTO entregas_avisos(aviso_id,dispositivo_id,geracao,estado)
  SELECT n.id,d.id,d.geracao,'suprimido' FROM novos n
  JOIN dispositivos_avisos d ON (d.academia_id,d.usuario_id)=(n.academia_id,n.usuario_id)
)
SELECT count(*)=2 AND (SELECT count(*) FROM mural WHERE post<=5)=5 AS ok FROM novos
\gset
\if :ok
  COMMIT;
  \echo COMUNIDADE_DEMO_OK
\else
  DO $$ BEGIN RAISE EXCEPTION 'Falha ao validar o mural da demonstração.'; END $$;
\endif
