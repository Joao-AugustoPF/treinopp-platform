BEGIN;
ALTER TABLE wa_canais
    DROP CONSTRAINT wa_canais_check,
    ALTER COLUMN waba_id DROP NOT NULL,
    ALTER COLUMN phone_number_id DROP NOT NULL,
    ADD COLUMN provedor text NOT NULL DEFAULT 'oficial' CHECK (provedor IN ('oficial','evolution')),
    ADD COLUMN evolution_instancia text,
    ADD COLUMN evolution_estado text,
    ADD CONSTRAINT wa_canais_provedor_dados CHECK (
      (provedor='oficial' AND waba_id IS NOT NULL AND phone_number_id IS NOT NULL
       AND evolution_instancia IS NULL AND evolution_estado IS NULL AND ativo=(token_enc IS NOT NULL)) OR
      (provedor='evolution' AND waba_id IS NULL AND phone_number_id IS NULL AND token_enc IS NULL
       AND evolution_instancia IS NOT NULL AND evolution_estado IS NOT NULL
       AND evolution_instancia ~ '^tp_[a-f0-9]{32}$'
       AND evolution_estado IN ('criando','conectando','conectado','desconectado')
       AND (evolution_estado <> 'conectado' OR telefone ~ '^[+][1-9][0-9]{9,14}$')
       AND ativo=(evolution_estado <> 'desconectado'))
    );
CREATE UNIQUE INDEX wa_evolution_instancia ON wa_canais(evolution_instancia) WHERE evolution_instancia IS NOT NULL;
CREATE UNIQUE INDEX wa_canal_ativo_telefone ON wa_canais(telefone) WHERE ativo AND telefone<>'';
COMMIT;
