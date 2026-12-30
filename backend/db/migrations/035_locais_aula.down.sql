BEGIN;
DROP TRIGGER aulas_lembrar_local ON aulas;
DROP FUNCTION lembrar_local_aula();
DROP TABLE locais_aula;
COMMIT;
