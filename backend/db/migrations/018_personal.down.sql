BEGIN;
DROP TRIGGER academias_tipo_imutavel ON academias;
DROP FUNCTION impedir_troca_tipo_espaco();
ALTER TABLE academias DROP CONSTRAINT academias_titular_fk,
    DROP CONSTRAINT academias_titular_tipo, DROP COLUMN titular_treinador_id, DROP COLUMN tipo;
COMMIT;
