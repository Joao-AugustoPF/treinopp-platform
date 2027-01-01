BEGIN;
DROP VIEW interacoes_avisos;
DROP FUNCTION comentario_visivel(bigint,bigint,bigint,bigint);
DROP TABLE denuncias_comentarios;
DROP TABLE comentarios_sociais;
COMMIT;
