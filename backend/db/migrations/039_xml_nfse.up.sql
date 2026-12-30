BEGIN;
ALTER TABLE fiscal_notas ADD COLUMN xml_autorizado bytea
    CHECK (xml_autorizado IS NULL OR (situacao='emitida' AND octet_length(xml_autorizado) BETWEEN 1 AND 2097152));
COMMIT;
