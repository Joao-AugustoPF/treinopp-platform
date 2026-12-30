BEGIN;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM wa_canais WHERE provedor='evolution') THEN
    RAISE EXCEPTION 'A reversão requer migração prévia do histórico Evolution';
  END IF;
END $$;
DROP INDEX wa_canal_ativo_telefone;
DROP INDEX wa_evolution_instancia;
ALTER TABLE wa_canais
    DROP CONSTRAINT wa_canais_provedor_dados,
    DROP COLUMN provedor,
    DROP COLUMN evolution_instancia,
    DROP COLUMN evolution_estado,
    ALTER COLUMN waba_id SET NOT NULL,
    ALTER COLUMN phone_number_id SET NOT NULL,
    ADD CONSTRAINT wa_canais_check CHECK (ativo=(token_enc IS NOT NULL));
COMMIT;
