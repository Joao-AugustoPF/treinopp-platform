BEGIN;
DROP TRIGGER treinadores_foto_exclusiva ON treinadores;
DROP TRIGGER alunos_sem_foto_treinador ON alunos;
DROP TRIGGER perfis_sem_foto_treinador ON perfis_sociais;
DROP TRIGGER publicacoes_sem_foto_treinador ON publicacoes_sociais;
DROP FUNCTION validar_foto_treinador();
ALTER TABLE treinadores DROP CONSTRAINT treinadores_foto_arquivo, DROP COLUMN foto_id;
COMMIT;
