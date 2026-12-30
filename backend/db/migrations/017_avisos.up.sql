BEGIN;
ALTER TABLE reservas ADD COLUMN cancelada_por_aula boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT reservas_cancelamento_aula CHECK (NOT cancelada_por_aula OR cancelada_em IS NOT NULL);
CREATE TABLE comunicados (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    autor_id bigint NOT NULL,
    chave text NOT NULL CHECK (length(chave) BETWEEN 1 AND 128),
    titulo text NOT NULL CHECK (length(btrim(titulo)) BETWEEN 1 AND 160),
    mensagem text NOT NULL CHECK (length(btrim(mensagem)) BETWEEN 1 AND 4000),
    tipo text NOT NULL CHECK (tipo IN ('info','warning','success','error')),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    cancelado_em timestamptz,
    UNIQUE (academia_id,id),
    UNIQUE (academia_id,autor_id,chave),
    FOREIGN KEY (academia_id,autor_id) REFERENCES vinculos(academia_id,usuario_id)
);
CREATE TABLE avisos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    origem text NOT NULL,
    referencia bigint NOT NULL,
    comunicado_id bigint,
    titulo text NOT NULL CHECK (length(btrim(titulo)) BETWEEN 1 AND 160),
    mensagem text NOT NULL CHECK (length(btrim(mensagem)) BETWEEN 1 AND 4000),
    tipo text NOT NULL CHECK (tipo IN ('info','warning','success','error')),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    lido_em timestamptz,
    limpo_em timestamptz,
    UNIQUE (academia_id,usuario_id,origem,referencia),
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id),
    FOREIGN KEY (academia_id,comunicado_id) REFERENCES comunicados(academia_id,id)
);
CREATE INDEX avisos_caixa ON avisos(academia_id,usuario_id,criado_em DESC,id DESC) WHERE limpo_em IS NULL;
CREATE TABLE dispositivos_avisos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    token text NOT NULL UNIQUE CHECK (length(token) BETWEEN 15 AND 256),
    academia_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    geracao bigint NOT NULL DEFAULT 1,
    cadastrado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ativo boolean NOT NULL DEFAULT true,
    FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id)
);
CREATE TABLE entregas_avisos (
    aviso_id bigint NOT NULL REFERENCES avisos(id),
    dispositivo_id bigint NOT NULL REFERENCES dispositivos_avisos(id),
    geracao bigint NOT NULL,
    estado text NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente','enviando','recibo','concluido','falhou','suprimido')),
    tentativas integer NOT NULL DEFAULT 0 CHECK (tentativas BETWEEN 0 AND 5),
    disponivel_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    ticket text,
    PRIMARY KEY (aviso_id,dispositivo_id,geracao)
);
CREATE INDEX entregas_avisos_fila ON entregas_avisos(disponivel_em) WHERE estado IN ('pendente','enviando','recibo');
-- A mesma seleção define a criação e a validade dos avisos automáticos.
CREATE VIEW eventos_avisos AS
SELECT t.academia_id,a.usuario_id,'treino'::text origem,t.id referencia,
       'Treino disponível'::text titulo,'Há um treino atribuído.'::text mensagem,'info'::text tipo
FROM treinos t JOIN alunos a ON (a.academia_id,a.id)=(t.academia_id,t.aluno_id)
JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
WHERE a.status='ativo' AND t.concluido_em IS NULL
UNION ALL
SELECT r.academia_id,a.usuario_id,'aula',r.id,'Aula cancelada','Uma aula reservada foi cancelada.','warning'
FROM reservas r JOIN aulas c ON (c.academia_id,c.id)=(r.academia_id,r.aula_id)
JOIN alunos a ON (a.academia_id,a.id)=(r.academia_id,r.aluno_id)
JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
WHERE c.status='cancelled' AND r.cancelada_por_aula AND r.cancelada_em IS NOT NULL AND a.status='ativo'
UNION ALL
SELECT p.academia_id,f.usuario_id,'comunidade',p.id,'Comunidade','Há uma nova publicação.','info'
FROM publicacoes_sociais p
JOIN treinadores t ON (t.academia_id,t.usuario_id)=(p.academia_id,p.autor_usuario_id) AND t.status<>'inativo'
JOIN vinculos autor ON (autor.academia_id,autor.usuario_id)=(p.academia_id,p.autor_usuario_id) AND autor.ativo
JOIN seguimentos_sociais f ON (f.academia_id,f.treinador_id)=(t.academia_id,t.id)
JOIN vinculos v ON (v.academia_id,v.usuario_id)=(f.academia_id,f.usuario_id) AND v.ativo
LEFT JOIN perfis_sociais s ON (s.academia_id,s.usuario_id)=(p.academia_id,p.autor_usuario_id)
WHERE p.notificar AND p.criado_em > f.criado_em AND COALESCE(s.privacidade->>'publicProfile','true')='true'
UNION ALL
SELECT m.academia_id,a.usuario_id,'cobranca',m.id,'Lembrete','Há um aviso de cobrança pendente.','warning'
FROM mensalidades m JOIN academias ac ON ac.id=m.academia_id
JOIN alunos a ON (a.academia_id,a.id)=(m.academia_id,m.aluno_id)
JOIN vinculos v ON (v.academia_id,v.usuario_id)=(a.academia_id,a.usuario_id) AND v.ativo
WHERE a.status='ativo' AND m.vencimento <= (CURRENT_TIMESTAMP AT TIME ZONE ac.fuso)::date
AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE (p.academia_id,p.mensalidade_id)=(m.academia_id,m.id) AND p.estornado_em IS NULL);
COMMIT;
