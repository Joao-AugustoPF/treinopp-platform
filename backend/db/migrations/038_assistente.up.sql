BEGIN;
ALTER TABLE ia_configuracoes
    ADD COLUMN chat boolean NOT NULL DEFAULT false,
    ADD COLUMN ao_abrir boolean NOT NULL DEFAULT false,
    ADD COLUMN tom text NOT NULL DEFAULT 'acolhedor' CHECK (tom IN ('acolhedor','direto','formal')),
    ADD COLUMN instrucoes text NOT NULL DEFAULT '' CHECK (char_length(instrucoes)<=1200);

CREATE TABLE ia_credenciais (
    academia_id bigint REFERENCES ia_configuracoes (academia_id),
    provedor text CHECK (provedor IN ('openai','anthropic')),
    pacote bytea NOT NULL CHECK (octet_length(pacote) BETWEEN 28 AND 4096),
    PRIMARY KEY (academia_id, provedor)
);

ALTER TABLE ia_metricas_diarias DROP CONSTRAINT ia_metricas_diarias_finalidade_check,
    ADD CHECK (finalidade IN ('resposta','treino','chat'));
COMMIT;
