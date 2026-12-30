BEGIN;

CREATE TABLE wa_automacoes (
    academia_id bigint PRIMARY KEY REFERENCES academias(id),
    configuracao jsonb NOT NULL CHECK (jsonb_typeof(configuracao)='object'),
    versao bigint NOT NULL DEFAULT 1 CHECK (versao > 0),
    autor_id bigint NOT NULL,
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (academia_id,autor_id) REFERENCES vinculos(academia_id,usuario_id)
);

-- Cada alteração é um novo comprovante. O telefone integra a autorização.
CREATE TABLE wa_consentimentos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    telefone text NOT NULL CHECK (telefone ~ '^[+][1-9][0-9]{9,14}$'),
    autorizado boolean NOT NULL,
    comprovante text NOT NULL CHECK (length(btrim(comprovante)) BETWEEN 1 AND 500),
    canal text NOT NULL CHECK (canal IN ('presencial','site','aplicativo','whatsapp','outro')),
    autor_id bigint NOT NULL,
    registrado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (academia_id,aluno_id) REFERENCES alunos(academia_id,id),
    FOREIGN KEY (academia_id,autor_id) REFERENCES vinculos(academia_id,usuario_id)
);
CREATE INDEX wa_consentimentos_aluno ON wa_consentimentos(academia_id,aluno_id,id DESC);

-- Uma reconexão pode reutilizar o mesmo ID de canal. Reservas antigas não
-- atravessam mudanças de estado ou de número do canal.
ALTER TABLE wa_canais ADD COLUMN automacao_geracao bigint NOT NULL DEFAULT 1 CHECK (automacao_geracao > 0);
CREATE FUNCTION wa_canal_geracao_automacao() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (OLD.ativo,OLD.provedor,OLD.telefone,OLD.evolution_estado) IS DISTINCT FROM
       (NEW.ativo,NEW.provedor,NEW.telefone,NEW.evolution_estado) THEN
        NEW.automacao_geracao := OLD.automacao_geracao + 1;
    ELSE
        NEW.automacao_geracao := OLD.automacao_geracao;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER wa_canal_geracao_automacao BEFORE UPDATE ON wa_canais
    FOR EACH ROW EXECUTE FUNCTION wa_canal_geracao_automacao();

-- O webhook e uma autorização explícita se serializam com o envio por telefone.
CREATE FUNCTION wa_travar_contato(academia bigint, numero text) RETURNS void LANGUAGE sql AS $$
    SELECT pg_advisory_xact_lock(hashtextextended('wa-contato:'||academia::text||':'||numero,0));
$$;
CREATE FUNCTION wa_opt_out_travar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM wa_travar_contato(NEW.academia_id,NEW.telefone);
    RETURN NEW;
END;
$$;
CREATE TRIGGER wa_opt_out_travar_contato BEFORE INSERT OR UPDATE ON wa_opt_out
    FOR EACH ROW EXECUTE FUNCTION wa_opt_out_travar();

-- Saídas automáticas não têm autor humano nem chave de envio manual.
ALTER TABLE wa_mensagens DROP CONSTRAINT wa_mensagens_check;
ALTER TABLE wa_mensagens ADD CONSTRAINT wa_mensagens_direcao_dados CHECK (
    (direcao='entrada' AND autor_id IS NULL AND chave IS NULL AND provedor_id IS NOT NULL AND estado='recebida') OR
    (direcao='saida' AND estado<>'recebida' AND
      ((autor_id IS NOT NULL AND chave IS NOT NULL) OR (autor_id IS NULL AND chave IS NULL)))
);

CREATE TABLE wa_automacao_envios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academia_id bigint NOT NULL,
    aluno_id bigint NOT NULL,
    telefone text NOT NULL CHECK (telefone ~ '^[+][1-9][0-9]{9,14}$'),
    canal_id bigint NOT NULL,
    canal_geracao bigint NOT NULL,
    motivo text NOT NULL CHECK (motivo IN ('inatividade','vencimento','atraso')),
    fato text NOT NULL,
    mensalidade_id bigint,
    versao bigint NOT NULL,
    mensagem_id bigint,
    situacao text NOT NULL DEFAULT 'pendente' CHECK (situacao IN ('pendente','enviada','falha','incerta','cancelada')),
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (academia_id,telefone,motivo,fato),
    UNIQUE (academia_id,mensagem_id),
    FOREIGN KEY (academia_id,aluno_id) REFERENCES alunos(academia_id,id),
    FOREIGN KEY (academia_id,canal_id) REFERENCES wa_canais(academia_id,id),
    FOREIGN KEY (academia_id,mensalidade_id) REFERENCES mensalidades(academia_id,id),
    FOREIGN KEY (academia_id,mensagem_id) REFERENCES wa_mensagens(academia_id,id),
    CHECK ((motivo='inatividade') = (mensalidade_id IS NULL))
);
CREATE INDEX wa_automacao_envios_pendentes ON wa_automacao_envios(id) WHERE situacao='pendente';
CREATE INDEX wa_automacao_envios_historico ON wa_automacao_envios(academia_id,id DESC);

COMMIT;
