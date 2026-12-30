BEGIN;
DELETE FROM ia_metricas_diarias WHERE finalidade='chat';
ALTER TABLE ia_metricas_diarias DROP CONSTRAINT ia_metricas_diarias_finalidade_check,
    ADD CHECK (finalidade IN ('resposta','treino'));
DROP TABLE ia_credenciais;
ALTER TABLE ia_configuracoes DROP COLUMN chat, DROP COLUMN ao_abrir, DROP COLUMN tom, DROP COLUMN instrucoes;
COMMIT;
