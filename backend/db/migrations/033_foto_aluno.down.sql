BEGIN;
DROP TRIGGER publicacoes_midia_exclusiva ON publicacoes_sociais;
DROP TRIGGER perfis_foto_exclusiva ON perfis_sociais;
DROP TRIGGER alunos_foto_exclusiva ON alunos;
DROP FUNCTION validar_exclusividade_foto_aluno();
DROP INDEX alunos_foto_arquivo_indice;
ALTER TABLE alunos DROP CONSTRAINT alunos_foto_arquivo, DROP COLUMN foto_id;
COMMIT;
