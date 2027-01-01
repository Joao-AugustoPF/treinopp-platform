BEGIN;
DELETE FROM agenda_faixas WHERE origem='visita';
DROP TABLE wa_visitas;
DROP FUNCTION sincronizar_visita_agenda();
ALTER TABLE agenda_faixas DROP CONSTRAINT agenda_faixas_origem_check,
 ADD CONSTRAINT agenda_faixas_origem_check CHECK (origem IN ('aula','avaliacao'));
DROP TABLE wa_treinos_curtos;
DROP TABLE wa_acoes_agente;
DROP TABLE wa_memorias;
DROP VIEW wa_contexto_assistentes;
DROP TRIGGER revisar_agente ON ia_agentes;
DROP FUNCTION wa_revisar_agente();
DROP TABLE wa_assistentes;
COMMIT;
