BEGIN;
DROP TRIGGER publicacoes_sem_capa ON publicacoes_sociais;
DROP TRIGGER perfis_sem_capa ON perfis_sociais;
DROP TRIGGER treinadores_sem_capa ON treinadores;
DROP TRIGGER alunos_sem_capa ON alunos;
DROP TRIGGER academia_validar_capa ON academias;
DROP FUNCTION validar_exclusividade_capa();
ALTER TABLE academias DROP COLUMN capa_id;
COMMIT;
