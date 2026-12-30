BEGIN;
ALTER TABLE treino_exercicios DROP COLUMN video_id;
ALTER TABLE exercicios DROP COLUMN video_id;
ALTER TABLE publicacoes_sociais DROP CONSTRAINT publicacoes_midia_arquivo;
ALTER TABLE perfis_sociais DROP CONSTRAINT perfis_foto_arquivo;
DROP TABLE links_arquivos;
DROP TABLE arquivos_privados;
COMMIT;
