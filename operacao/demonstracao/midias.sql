\ir alvo.sql

-- A autorização vale só para a demo já populada, sem novos membros ou integrações.
SELECT :'aplicada'::boolean
  AND NOT EXISTS (SELECT FROM vinculos WHERE academia_id=:academia AND usuario_id<>:gestor)
  AND NOT EXISTS (SELECT FROM wa_canais WHERE academia_id=:academia AND ativo)
  AND NOT EXISTS (SELECT FROM mp_conexoes WHERE academia_id=:academia AND desconectado_em IS NULL)
  AND NOT EXISTS (SELECT FROM fiscal_configuracoes WHERE academia_id=:academia AND ativa)
  AS permitido,
  EXISTS (SELECT FROM arquivos_privados WHERE academia_id=:academia AND chave LIKE 'demo-v1-midia-%') AS instalada
\gset
\if :permitido
\else
  DO $$ BEGIN RAISE EXCEPTION 'A instalação não é a demonstração privada esperada.'; END $$;
\endif
\if :instalada
  COMMIT;
  \echo MIDIAS_EXISTENTES - nenhuma escrita.
  \quit
\endif

SELECT dia AS criacao FROM movimentos_matricula
WHERE academia_id=:academia AND autor_id=:gestor AND revisao='demo-v1-pausa-28'
\gset

-- Os IDs reais podem conter lacunas. Bloqueamos apenas os cadastros de demonstração.
CREATE TEMP TABLE alunos_demo ON COMMIT DROP AS
SELECT a.id, 'aluno-'||n||'.jpg' AS arquivo, a.foto_id IS NULL AS precisa
FROM generate_series(1,36) n JOIN alunos a ON a.email='aluno.'||n||'@demo.treinopp.invalid'
WHERE a.academia_id=:academia AND a.usuario_id IS NULL FOR UPDATE OF a;

CREATE TEMP TABLE equipe_demo ON COMMIT DROP AS
SELECT t.id, 'treinador-'||n||'.jpg' AS arquivo, t.foto_id IS NULL AND coalesce(t.foto,'')='' AS precisa
FROM generate_series(1,5) n JOIN treinadores t ON t.email='equipe.'||n||'@demo.treinopp.invalid'
WHERE t.academia_id=:academia AND t.usuario_id IS NULL FOR UPDATE OF t;

CREATE TEMP TABLE pacote (nome text PRIMARY KEY, dados text NOT NULL) ON COMMIT DROP;
\copy pacote FROM PROGRAM 'sh /demo/ler-midias.sh'

CREATE TEMP TABLE movimentos ON COMMIT DROP AS
SELECT e.id,p.nome AS arquivo,e.video_id IS NULL AS precisa
FROM exercicios e JOIN pacote p ON p.nome='exercicio-'||e.movekit_id||'.mp4'
WHERE e.academia_id=:academia AND e.arquivado_em IS NULL FOR UPDATE OF e;

CREATE TEMP TABLE mural (arquivo text PRIMARY KEY, texto text, dias integer) ON COMMIT DROP;
INSERT INTO mural VALUES
  ('funcional.webp','[Demo] Circuito funcional na Arena. Veja os horários e as vagas em Aulas.',1),
  ('yoga.webp','[Demo] Yoga às 7h na Sala Zen. Traga sua garrafa e chegue alguns minutos antes.',3),
  ('forca.webp','[Demo] Força em grupo no Estúdio 1. Turmas de até seis pessoas.',6);

SELECT (SELECT count(*) FROM alunos_demo)=36 AND (SELECT count(*) FROM equipe_demo)=5
  AND (SELECT count(*) FROM movimentos)=30 AND (SELECT count(*) FROM pacote)=76
  AND NOT EXISTS (
    SELECT arquivo FROM alunos_demo UNION ALL SELECT arquivo FROM equipe_demo
    UNION ALL SELECT arquivo FROM movimentos UNION ALL SELECT arquivo FROM mural
    UNION ALL VALUES ('capa.webp'),('marca.png')
    EXCEPT SELECT nome FROM pacote
  ) AS completo
\gset
\if :completo
\else
  DO $$ BEGIN RAISE EXCEPTION 'Pacote ou cadastros da demonstração incompletos.'; END $$;
\endif

-- Evita criar arquivos sem destino e preserva as fotos e os vídeos já escolhidos pelo gestor.
CREATE TEMP TABLE anexos ON COMMIT DROP AS
SELECT arquivo,'demo-v1-midia-'||gen_random_uuid()||'-'||gen_random_uuid() AS chave
FROM (
  SELECT arquivo FROM alunos_demo WHERE precisa
  UNION ALL SELECT arquivo FROM equipe_demo WHERE precisa
  UNION ALL SELECT arquivo FROM movimentos WHERE precisa
  UNION ALL SELECT arquivo FROM mural
  UNION ALL SELECT 'capa.webp' FROM academias WHERE id=:academia AND capa_id IS NULL
  UNION ALL SELECT 'marca.png' WHERE NOT EXISTS (
    SELECT FROM perfis_sociais WHERE academia_id=:academia AND usuario_id=:gestor AND foto_id IS NOT NULL
  )
) itens;

INSERT INTO arquivos_privados (academia_id,usuario_id,chave,tipo,conteudo)
SELECT :academia,:gestor,a.chave,
  CASE split_part(p.nome,'.',2) WHEN 'jpg' THEN 'image/jpeg' WHEN 'png' THEN 'image/png'
       WHEN 'webp' THEN 'image/webp' WHEN 'mp4' THEN 'video/mp4' END,
  decode(p.dados,'base64')
FROM anexos a JOIN pacote p ON p.nome=a.arquivo;

CREATE TEMP VIEW gravados AS
SELECT a.arquivo,f.id FROM anexos a JOIN arquivos_privados f USING (chave)
WHERE f.academia_id=:academia AND f.usuario_id=:gestor;

UPDATE alunos a SET foto_id=f.id
FROM alunos_demo d JOIN gravados f USING (arquivo)
WHERE a.academia_id=:academia AND a.id=d.id AND a.foto_id IS NULL;

UPDATE treinadores t SET foto_id=f.id, foto_agenda_id=CASE WHEN t.status='ativo' THEN f.id END
FROM equipe_demo d JOIN gravados f USING (arquivo)
WHERE t.academia_id=:academia AND t.id=d.id AND t.foto_id IS NULL;

UPDATE academias SET capa_id=f.id FROM gravados f
WHERE academias.id=:academia AND capa_id IS NULL AND f.arquivo='capa.webp';

-- Marca institucional apenas no perfil social do espaço. Não altera a identidade de login.
INSERT INTO perfis_sociais (academia_id,usuario_id,nome,foto_id)
VALUES (:academia,:gestor,'TreinOPP Demo',(SELECT id FROM gravados WHERE arquivo='marca.png'))
ON CONFLICT (academia_id,usuario_id) DO UPDATE SET
  nome=coalesce(perfis_sociais.nome,EXCLUDED.nome),foto_id=coalesce(perfis_sociais.foto_id,EXCLUDED.foto_id)
WHERE perfis_sociais.nome IS NULL OR perfis_sociais.foto_id IS NULL;

INSERT INTO publicacoes_sociais (academia_id,autor_usuario_id,conteudo,midia_id,notificar,criado_em,atualizado_em)
SELECT :academia,:gestor,m.texto,f.id,false,now()-make_interval(days=>m.dias),now()-make_interval(days=>m.dias)
FROM mural m JOIN gravados f USING (arquivo);

UPDATE exercicios e SET video_id=f.id
FROM movimentos m JOIN gravados f USING (arquivo)
WHERE e.academia_id=:academia AND e.id=m.id AND e.video_id IS NULL;

-- Só completar as prescrições originais ainda intactas, nunca propagar para treinos novos.
UPDATE treino_exercicios x SET video_id=f.id
FROM treinos t JOIN alunos_demo a ON t.aluno_id=a.id
CROSS JOIN movimentos m JOIN gravados f ON f.arquivo=m.arquivo
WHERE t.academia_id=:academia AND x.academia_id=:academia AND x.treino_id=t.id AND x.exercicio_id=m.id
  AND x.video_id IS NULL AND t.criado_em IN (:'criacao'::date-42,:'criacao'::date-18)
  AND t.atualizado_em=coalesce(t.concluido_em,t.criado_em);

SELECT (SELECT count(*) FROM alunos a JOIN alunos_demo d USING (id) WHERE a.foto_id IS NOT NULL) AS alunos,
  (SELECT count(*) FROM treinadores t JOIN equipe_demo d USING (id) WHERE t.foto_id IS NOT NULL OR t.foto<>'') AS equipe,
  (SELECT count(*) FROM exercicios e JOIN movimentos m USING (id) WHERE e.video_id IS NOT NULL) AS videos,
  (SELECT count(*) FROM treino_exercicios x JOIN gravados f ON x.video_id=f.id WHERE x.academia_id=:academia) AS itens,
  (SELECT count(*) FROM publicacoes_sociais p JOIN gravados f ON p.midia_id=f.id WHERE p.academia_id=:academia AND NOT p.notificar) AS posts,
  (SELECT count(*) FROM academias WHERE id=:academia AND capa_id IS NOT NULL) AS capa,
  (SELECT count(*) FROM gravados) AS gravados
\gset
SELECT :alunos=36 AND :equipe=5 AND :videos=30 AND :posts=3 AND :capa=1 AS valida
\gset
\if :valida
  COMMIT;
  \echo MIDIAS_OK alunos=:alunos equipe=:equipe capa=:capa posts=:posts videos=:videos prescricoes=:itens arquivos_novos=:gravados
\else
  DO $$ BEGIN RAISE EXCEPTION 'Falha ao vincular mídias da demonstração.'; END $$;
\endif
