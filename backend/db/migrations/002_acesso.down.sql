BEGIN;

DROP TABLE papeis_do_vinculo;
ALTER TABLE usuarios DROP CONSTRAINT usuarios_identidade_unique;
ALTER TABLE usuarios DROP COLUMN subject, DROP COLUMN issuer;
ALTER TABLE academias DROP COLUMN fuso, DROP COLUMN nome;

COMMIT;
