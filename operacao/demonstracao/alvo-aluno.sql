\ir alvo.sql

-- O alvo trava a academia e exige o administrador original. A conta da loja
-- deve continuar exclusivamente como aluno, sem acesso ao painel ou aos demais espaços.
SELECT a.id AS aluno, a.usuario_id AS titular, a.treinador_id AS treinador
FROM alunos a
JOIN usuarios u ON u.id=a.usuario_id AND u.issuer=:'emissor'
JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
JOIN treinadores t ON (t.academia_id,t.id)=(a.academia_id,a.treinador_id)
WHERE :'aplicada'::boolean AND a.academia_id=:academia AND a.status='ativo'
  AND a.email='revisao.ios@demo.treinopp.invalid' AND a.nome='Alex Revisão'
  AND t.email='equipe.2@demo.treinopp.invalid' AND t.status='ativo'
  AND (SELECT count(*) FROM vinculos WHERE usuario_id=u.id)=1
  -- Só os perfis locais do mural, sem login e sem outro papel, ficam fora da contagem.
  AND (SELECT count(*) FROM vinculos m JOIN usuarios x ON x.id=m.usuario_id
    WHERE m.academia_id=:academia AND NOT (
      x.issuer='https://perfis.demo.treinopp.invalid' AND x.subject ~ '^demo-comunidade-[1-6]$'
      AND (SELECT array_agg(papel::text) FROM papeis_do_vinculo WHERE usuario_id=x.id) IS NOT DISTINCT FROM ARRAY['aluno']
      AND NOT EXISTS (SELECT FROM vinculos WHERE usuario_id=x.id AND academia_id<>:academia)
      AND NOT EXISTS (SELECT FROM liberacoes_espacos WHERE usuario_id=x.id)
    ))=2
  AND (SELECT array_agg(papel::text) FROM papeis_do_vinculo WHERE usuario_id=u.id)=ARRAY['aluno']
  AND NOT EXISTS (SELECT FROM liberacoes_espacos WHERE usuario_id=u.id)
  AND NOT EXISTS (SELECT FROM wa_canais WHERE academia_id=:academia AND ativo)
  AND NOT EXISTS (SELECT FROM mp_conexoes WHERE academia_id=:academia AND desconectado_em IS NULL)
  AND NOT EXISTS (SELECT FROM fiscal_configuracoes WHERE academia_id=:academia AND ativa)
FOR UPDATE OF a,v
\gset
