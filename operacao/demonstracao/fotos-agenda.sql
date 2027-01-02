\ir alvo-aluno.sql

-- A Demo já existia antes do opt-in. Só os quatro retratos originais em
-- cadastros ainda intactos podem ser liberados por esta operação.
WITH originais(n,nome,hash) AS (VALUES
  (1,'Marina Valença','0e1c9267ce3fbff5e188c0ce3aee62e342f2ac7aca2d424fd1098bf26b42d9f8'),
  (2,'Caio Siqueira','72b3af341aada52256f552472df9ca43dc12d63716c0a0cd4db43200d14d2f1e'),
  (3,'Bianca Tavares','3cd90b56c9607306c45847ac9ac6835fa7eabb633a2b4ed148d1478aa0403e17'),
  (4,'André Lins','fd0424e2b8ba3c88c8670cdb4a0986c8050a83ce0a1fd0c965248d3a4f6869d8')
), liberadas AS (
  UPDATE treinadores t SET foto_agenda_id=f.id, atualizado_em=clock_timestamp()
  FROM originais o, arquivos_privados f
  WHERE t.academia_id=:academia AND t.usuario_id IS NULL AND t.status='ativo'
    AND t.email='equipe.'||o.n||'@demo.treinopp.invalid' AND t.nome=o.nome
    AND t.foto_agenda_id IS NULL AND t.foto_id=f.id AND f.academia_id=:academia
    AND f.usuario_id=:gestor AND f.chave LIKE 'demo-v1-midia-%' AND f.tipo='image/jpeg'
    AND t.atualizado_em<=f.criado_em AND sha256(f.conteudo)=decode(o.hash,'hex')
  RETURNING t.id
)
SELECT count(*) AS novas FROM liberadas
\gset
COMMIT;
\echo FOTOS_AGENDA_OK novas=:novas
