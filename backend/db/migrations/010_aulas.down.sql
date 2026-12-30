BEGIN;

DROP TRIGGER avaliacoes_agenda_faixa ON avaliacoes;
DROP TRIGGER aulas_agenda_faixa ON aulas;
DROP FUNCTION sincronizar_agenda_faixa();
DROP TABLE agenda_faixas;
ALTER TABLE aulas
    DROP COLUMN atualizado_em,
    DROP COLUMN criado_em,
    DROP COLUMN status,
    DROP COLUMN tipo;

COMMIT;
