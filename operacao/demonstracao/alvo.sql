BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '25s';
SET LOCAL TIME ZONE 'America/Sao_Paulo';

-- \gset interrompe se não houver exatamente um resultado. Serializa duas cargas.
SELECT g.id AS academia, u.id AS gestor
FROM academias g
JOIN liberacoes_espacos l ON l.academia_id=g.id AND l.tipo='academia'
JOIN vinculos v ON v.academia_id=g.id AND v.usuario_id=l.usuario_id AND v.ativo
JOIN papeis_do_vinculo p ON p.academia_id=g.id AND p.usuario_id=v.usuario_id AND p.papel='admin'
JOIN usuarios u ON u.id=v.usuario_id AND u.issuer=:'emissor'
WHERE g.nome='TreinOPP Demo' AND g.tipo='academia' AND g.fuso='America/Sao_Paulo'
  AND g.id=(SELECT min(id) FROM academias) AND l.id=(SELECT min(id) FROM liberacoes_espacos)
  AND (SELECT count(*) FROM academias WHERE nome=g.nome)=1
FOR UPDATE OF g
\gset

SELECT EXISTS (SELECT FROM despesas WHERE academia_id=:academia AND chave='demo-v1-0-1') AS aplicada
\gset
