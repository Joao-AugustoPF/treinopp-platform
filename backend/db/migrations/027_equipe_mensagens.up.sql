BEGIN;

-- Fonte única para a caixa, a distribuição, as sugestões e os envios.
CREATE VIEW wa_equipe AS
SELECT v.academia_id, v.usuario_id, t.id AS treinador_id, p.admin, p.recepcao,
       p.admin OR p.recepcao AS gestao,
       coalesce(nullif(trim(s.nome), ''), nullif(trim(t.nome), ''),
           CASE WHEN p.admin THEN 'Administrador' WHEN p.recepcao THEN 'Recepção' ELSE 'Treinador' END
           || ' ' || v.usuario_id::text) AS nome
FROM vinculos v
JOIN (
    SELECT academia_id, usuario_id, bool_or(papel='admin') AS admin,
           bool_or(papel='recepcao') AS recepcao, bool_or(papel='treinador') AS treinador
    FROM papeis_do_vinculo GROUP BY academia_id, usuario_id
) p USING (academia_id, usuario_id)
LEFT JOIN treinadores t ON t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id
    AND t.status='ativo' AND p.treinador
LEFT JOIN perfis_sociais s ON s.academia_id=v.academia_id AND s.usuario_id=v.usuario_id
WHERE v.ativo AND (p.admin OR p.recepcao OR t.id IS NOT NULL);

-- Associação automática somente quando o contato identifica um único aluno ativo.
CREATE VIEW wa_contatos AS
WITH contatos AS (
    SELECT a.academia_id, a.id AS aluno_id,
           CASE WHEN length(t.numero) IN (10,11) AND trim(a.telefone) NOT LIKE '+%'
                THEN '+55' ELSE '+' END || t.numero AS telefone
    FROM alunos a
    CROSS JOIN LATERAL (SELECT regexp_replace(a.telefone,'[^0-9]','','g') AS numero) t
    LEFT JOIN vinculos v ON v.academia_id=a.academia_id AND v.usuario_id=a.usuario_id
    WHERE a.status='ativo' AND (a.usuario_id IS NULL OR v.ativo)
)
SELECT academia_id, telefone, min(aluno_id) AS aluno_id FROM contatos
WHERE telefone ~ '^[+][1-9][0-9]{9,14}$'
GROUP BY academia_id, telefone HAVING count(*)=1;

CREATE VIEW wa_situacao_conversas AS
SELECT c.academia_id, c.id AS conversa_id, a.provedor,
       CASE
          WHEN c.estado='encerrada' THEN 'encerrada'
          WHEN NOT a.ativo OR (a.provedor='evolution' AND a.evolution_estado<>'conectado') THEN 'desconectado'
          WHEN EXISTS (SELECT 1 FROM wa_opt_out o WHERE o.academia_id=c.academia_id AND o.telefone=c.telefone) THEN 'opt_out'
          WHEN a.provedor='oficial' AND (c.ultima_entrada IS NULL OR c.ultima_entrada<=now()-interval '24 hours') THEN 'janela'
          ELSE NULL
       END AS bloqueio
FROM wa_conversas c JOIN wa_canais a ON a.academia_id=c.academia_id AND a.id=c.canal_id;
CREATE INDEX wa_opt_out_contato ON wa_opt_out (academia_id, telefone);

COMMIT;
