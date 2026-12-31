-- Os números locais amarram os exemplos sem depender das sequências do banco.
-- Contatos com DDD 00 e domínio reservado. Nenhuma identidade ou convite.
CREATE TEMP TABLE equipe ON COMMIT DROP AS
SELECT n,nome,areas,bio,'equipe.'||n||'@demo.treinopp.invalid' AS email
FROM (VALUES
  (1,'Marina Valença','["Yoga","Mobilidade"]','Conduz as turmas de yoga e mobilidade da manhã.'),
  (2,'Caio Siqueira','["Musculação","Hipertrofia"]','Acompanha a adaptação à sala de musculação.'),
  (3,'Bianca Tavares','["Funcional","Condicionamento físico"]','Organiza circuitos em pequenos grupos.'),
  (4,'André Lins','["Treinamento de força","Personal trainer"]','Acompanha os programas de força e as avaliações.'),
  (5,'Raquel Viana','["Pilates","Alongamento"]','Responsável pelas turmas de pilates.')
) t(n,nome,areas,bio);

INSERT INTO treinadores (academia_id,nome,email,telefone,data_nascimento,status,especialidades,biografia,criado_em,atualizado_em)
SELECT :academia,nome,email,'0090100000'||n,date '1984-06-07'+n*773,
  CASE WHEN n=5 THEN 'ferias' ELSE 'ativo' END,areas::jsonb,bio,now()-interval '16 months',now()
FROM equipe ORDER BY n;

CREATE TEMP VIEW tecnicos AS
SELECT e.n,t.id FROM equipe e JOIN treinadores t ON t.academia_id=:academia AND t.email=e.email;

CREATE TEMP TABLE turma ON COMMIT DROP AS
SELECT n::int,nome,'aluno.'||n||'@demo.treinopp.invalid' AS email
FROM unnest(ARRAY[
  'Ana Luísa Moraes','Bruno Reis','Camila Fontes','Diego Carvalho','Elisa Pires','Felipe Azevedo',
  'Gabriela Martins','Henrique Campos','Isadora Melo','João Bento','Karen Nóbrega','Lucas Farias',
  'Manuela Ribeiro','Nicolas Prado','Olívia Duarte','Pedro César','Renata Monteiro','Samuel Rocha',
  'Talita Costa','Vinícius Mendes','Vitória Gomes','Wesley Torres','Yasmin Pacheco','Rafael Borges',
  'Lara Bastos','Gustavo Dias','Letícia Soares','Miguel Paiva','Natália Freire','Eduardo Luz',
  'Sabrina Nunes','Arthur Peixoto','Julia Cardoso','Rodrigo Cunha','Luana Almeida','Mateus Barros'
]) WITH ORDINALITY t(nome,n);

INSERT INTO alunos (academia_id,treinador_id,status,nome,email,telefone,data_nascimento,criado_em,atualizado_em)
SELECT :academia,CASE WHEN a.n<=32 THEN t.id END,
  CASE WHEN a.n<=28 THEN 'ativo' WHEN a.n<=32 THEN 'inativo' WHEN a.n<=34 THEN 'pendente' ELSE 'bloqueado' END,
  a.nome,a.email,'0090200'||lpad(a.n::text,4,'0'),date '1970-01-01'+(a.n*1871)%13200,
  now()-make_interval(days=>CASE WHEN a.n IN (25,26,33,34) THEN 2+a.n%6 ELSE 170+a.n*5 END),now()
FROM turma a JOIN tecnicos t ON t.n=1+(a.n-1)%4 ORDER BY a.n;

CREATE TEMP VIEW participantes AS
SELECT t.n,a.id,a.treinador_id FROM turma t JOIN alunos a ON a.academia_id=:academia AND a.email=t.email;

INSERT INTO acompanhamentos (academia_id,aluno_id,autor_id,texto,retorno_em,chave,criado_em)
SELECT :academia,a.id,:gestor,nota,current_date+dias,'demo-v1-retorno-'||a.n,now()-interval '3 days'
FROM participantes a JOIN (VALUES
  (20,'Revisar a ficha de força no próximo encontro.',2),
  (21,'Prefere voltar no horário do almoço. Ver vagas no funcional.',0),
  (22,'Combinar uma aula de retorno pela manhã.',-1),
  (23,'Revisar a frequência após a mudança de horário.',1),
  (24,'Agendar nova avaliação de mobilidade.',0),
  (29,'Verificar interesse na renovação do plano.',3)
) t(n,nota,dias) USING (n);
