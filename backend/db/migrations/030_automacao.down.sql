BEGIN;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM wa_mensagens WHERE direcao='saida' AND autor_id IS NULL AND chave IS NULL)
       OR EXISTS (SELECT 1 FROM wa_consentimentos)
       OR EXISTS (SELECT 1 FROM wa_automacoes)
       OR EXISTS (SELECT 1 FROM wa_automacao_envios) THEN
        RAISE EXCEPTION 'Não é possível reverter a automação com histórico registrado.';
    END IF;
END;
$$;
DROP TABLE wa_automacao_envios;
ALTER TABLE wa_mensagens DROP CONSTRAINT wa_mensagens_direcao_dados;
ALTER TABLE wa_mensagens ADD CONSTRAINT wa_mensagens_check CHECK (
    (direcao='entrada' AND autor_id IS NULL AND chave IS NULL AND provedor_id IS NOT NULL AND estado='recebida') OR
    (direcao='saida' AND autor_id IS NOT NULL AND chave IS NOT NULL AND estado<>'recebida')
);
DROP TRIGGER wa_opt_out_travar_contato ON wa_opt_out;
DROP FUNCTION wa_opt_out_travar();
DROP FUNCTION wa_travar_contato(bigint,text);
DROP TRIGGER wa_canal_geracao_automacao ON wa_canais;
DROP FUNCTION wa_canal_geracao_automacao();
ALTER TABLE wa_canais DROP COLUMN automacao_geracao;
DROP TABLE wa_consentimentos;
DROP TABLE wa_automacoes;
COMMIT;
