BEGIN;

CREATE TABLE comentarios_sociais (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    publicacao_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    chave text NOT NULL CHECK (length(chave) BETWEEN 1 AND 128),
    conteudo text NOT NULL CHECK (length(btrim(conteudo)) BETWEEN 1 AND 500),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,publicacao_id,usuario_id,chave),
    FOREIGN KEY (academia_id,publicacao_id) REFERENCES publicacoes_sociais(academia_id,id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id)
);
CREATE INDEX comentarios_por_post ON comentarios_sociais(academia_id,publicacao_id,id DESC);

CREATE TABLE denuncias_comentarios (
    academia_id bigint NOT NULL,
    comentario_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    revisada_em timestamptz,
    PRIMARY KEY (academia_id,comentario_id,usuario_id),
    FOREIGN KEY (academia_id,comentario_id) REFERENCES comentarios_sociais(academia_id,id) ON DELETE CASCADE,
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE
);

-- A contagem, a lista e o aviso usam as mesmas restrições do leitor.
CREATE FUNCTION comentario_visivel(unidade bigint, leitor bigint, autor bigint, comentario bigint)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT contato_social(unidade,leitor,autor)
    AND EXISTS (SELECT FROM vinculos v LEFT JOIN perfis_sociais s USING(academia_id,usuario_id)
      WHERE v.academia_id=unidade AND v.usuario_id=autor AND v.ativo
        AND (autor=leitor OR COALESCE(s.privacidade->>'publicProfile','true')='true'))
    AND NOT EXISTS (SELECT FROM denuncias_comentarios
      WHERE academia_id=unidade AND comentario_id=comentario AND usuario_id=leitor)
$$;

-- A chave de curtida permanece a mesma se o aluno descurtir e curtir novamente.
-- O nome é resolvido ao ler o aviso, sem armazenar a identidade ou a fala na mensagem.
CREATE VIEW interacoes_avisos AS
SELECT i.academia_id,p.autor_usuario_id AS usuario_id,i.origem,i.referencia,i.publicacao_id,i.ator_id,
       CASE WHEN i.comentario THEN 'Novo comentário' ELSE 'Nova curtida' END AS titulo,
       CASE WHEN COALESCE(s.privacidade->>'publicProfile','true')='true'
            THEN COALESCE(s.nome,a.nome,t.nome,'Alguém') ELSE 'Alguém' END ||
       CASE WHEN i.comentario THEN ' comentou na sua publicação.' ELSE ' curtiu sua publicação.' END AS descricao
FROM (
    SELECT academia_id,publicacao_id,usuario_id AS ator_id,'curtida:'||usuario_id AS origem,publicacao_id AS referencia,false AS comentario
    FROM curtidas_sociais
    UNION ALL
    SELECT academia_id,publicacao_id,usuario_id,'comentario',id,true FROM comentarios_sociais
) i
JOIN publicacoes_sociais p ON p.academia_id=i.academia_id AND p.id=i.publicacao_id
JOIN vinculos v ON v.academia_id=i.academia_id AND v.usuario_id=i.ator_id AND v.ativo
JOIN vinculos dono ON dono.academia_id=p.academia_id AND dono.usuario_id=p.autor_usuario_id AND dono.ativo
LEFT JOIN perfis_sociais s ON s.academia_id=i.academia_id AND s.usuario_id=i.ator_id
LEFT JOIN alunos a ON a.academia_id=i.academia_id AND a.usuario_id=i.ator_id
LEFT JOIN treinadores t ON t.academia_id=i.academia_id AND t.usuario_id=i.ator_id
WHERE p.autor_usuario_id<>i.ator_id
  AND post_visivel(i.academia_id,i.ator_id,p.autor_usuario_id,i.publicacao_id)
  AND contato_social(i.academia_id,p.autor_usuario_id,i.ator_id)
  AND (NOT i.comentario OR comentario_visivel(i.academia_id,p.autor_usuario_id,i.ator_id,i.referencia));

COMMIT;
