BEGIN;
DROP TRIGGER triagens_guardar_historico ON triagens_treino;
DROP FUNCTION guardar_historico_triagem();
DROP FUNCTION respostas_historico_triagem(jsonb);
DROP TABLE historico_triagens;
COMMIT;
