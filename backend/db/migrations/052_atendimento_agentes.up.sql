BEGIN;

CREATE TABLE wa_assistentes (
 academia_id bigint NOT NULL,
 usuario_id bigint NOT NULL,
 versao integer NOT NULL DEFAULT 1 CHECK (versao>0),
 ativo boolean NOT NULL DEFAULT false,
 agente_id uuid,
 regras jsonb NOT NULL CHECK (jsonb_typeof(regras)='object'),
 alterada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(academia_id,usuario_id),
 FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id) ON DELETE CASCADE,
 FOREIGN KEY (academia_id,usuario_id,agente_id) REFERENCES ia_agentes(academia_id,usuario_id,id)
);

-- Editar instruções ou remover o perfil exige uma nova escolha para o canal.
CREATE FUNCTION wa_revisar_agente() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE wa_assistentes SET ativo=false,versao=versao+1,alterada_em=clock_timestamp(),
 agente_id=CASE WHEN TG_OP='DELETE' THEN NULL ELSE agente_id END
 WHERE academia_id=OLD.academia_id AND usuario_id=OLD.usuario_id AND agente_id=OLD.id;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER revisar_agente BEFORE DELETE OR UPDATE OF perfil ON ia_agentes FOR EACH ROW EXECUTE FUNCTION wa_revisar_agente();

-- A memória guarda apenas escolhas estruturadas. Nenhuma cópia da conversa ou da triagem.
CREATE TABLE wa_memorias (
 academia_id bigint NOT NULL,
 usuario_id bigint NOT NULL,
 aluno_id bigint NOT NULL,
 turno text NOT NULL DEFAULT '' CHECK (turno IN ('','manha','tarde','noite')),
 retorno text NOT NULL DEFAULT '' CHECK (retorno IN ('','facil','bom','dificil')),
 atualizada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(academia_id,usuario_id,aluno_id),
 FOREIGN KEY (academia_id,usuario_id) REFERENCES wa_assistentes(academia_id,usuario_id) ON DELETE CASCADE,
 FOREIGN KEY (academia_id,aluno_id) REFERENCES alunos(academia_id,id) ON DELETE CASCADE
);

CREATE VIEW wa_contexto_assistentes AS
SELECT c.academia_id,c.id AS conversa_id,c.responsavel_id AS usuario_id,c.aluno_id,c.ultima_entrada,
 p.agente_id,p.versao,p.regras,p.alterada_em,p.ativo,h.automacao_geracao AS geracao,
 e.admin,e.gestao,e.treinador_id,e.admin OR e.treinador_id=al.treinador_id AS pode_treinar,
 coalesce(k.autorizado AND k.telefone=c.telefone,false) AS consentido,
 s.bloqueio IS NULL AND c.ultima_entrada>now()-interval '24 hours' AND
 NOT EXISTS (SELECT 1 FROM triagens_treino t WHERE t.academia_id=c.academia_id AND t.aluno_id=c.aluno_id
 AND t.estado='aberta' AND t.modo='whatsapp' AND t.expira_em>now()) AS pode_responder
FROM wa_conversas c
JOIN wa_assistentes p ON p.academia_id=c.academia_id AND p.usuario_id=c.responsavel_id
JOIN wa_equipe e ON e.academia_id=c.academia_id AND e.usuario_id=c.responsavel_id
JOIN wa_canais h ON h.academia_id=c.academia_id AND h.id=c.canal_id
JOIN wa_situacao_conversas s ON s.academia_id=c.academia_id AND s.conversa_id=c.id
LEFT JOIN alunos al ON al.academia_id=c.academia_id AND al.id=c.aluno_id
LEFT JOIN LATERAL (SELECT autorizado,telefone FROM wa_consentimentos WHERE academia_id=c.academia_id
 AND aluno_id=c.aluno_id ORDER BY id DESC LIMIT 1) k ON true
WHERE (e.gestao OR al.treinador_id IS NULL OR e.treinador_id=al.treinador_id)
 AND c.substituida_em IS NULL AND s.bloqueio IS DISTINCT FROM 'contato_alterado';

CREATE TABLE wa_acoes_agente (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 academia_id bigint NOT NULL,
 usuario_id bigint NOT NULL,
 conversa_id bigint NOT NULL,
 mensagem_id bigint NOT NULL,
 versao integer NOT NULL,
 geracao bigint NOT NULL,
 origem text NOT NULL CHECK (origem IN ('entrada','conclusao','ausencia','lembrete')),
 chave text NOT NULL,
 estado text NOT NULL DEFAULT 'fila' CHECK (estado IN ('fila','processando','revisar','humano','enviando','enviada','resolvida','superada','falha')),
 categoria text NOT NULL DEFAULT '',
 titulo text NOT NULL DEFAULT '',
 resposta text NOT NULL DEFAULT '',
 dados jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(dados)='object'),
 criada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 atualizada_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE (academia_id,chave),
 FOREIGN KEY (academia_id,usuario_id) REFERENCES wa_assistentes(academia_id,usuario_id) ON DELETE CASCADE,
 FOREIGN KEY (academia_id,conversa_id) REFERENCES wa_conversas(academia_id,id),
 FOREIGN KEY (academia_id,mensagem_id) REFERENCES wa_mensagens(academia_id,id)
);
CREATE INDEX wa_acoes_fila ON wa_acoes_agente (estado,atualizada_em) WHERE estado IN ('fila','processando','enviando');
CREATE INDEX wa_acoes_painel ON wa_acoes_agente (academia_id,usuario_id,estado,id DESC);
CREATE INDEX wa_acoes_conversa ON wa_acoes_agente (academia_id,conversa_id,id DESC);

-- A duração de uma alternativa é declarada pelo treinador e invalidada na edição do treino.
CREATE TABLE wa_treinos_curtos (
 academia_id bigint NOT NULL,
 treino_id bigint NOT NULL,
 usuario_id bigint NOT NULL,
 minutos integer NOT NULL CHECK (minutos BETWEEN 5 AND 180),
 versao_treino timestamptz NOT NULL,
 PRIMARY KEY (academia_id,treino_id),
 FOREIGN KEY (academia_id,treino_id) REFERENCES treinos(academia_id,id) ON DELETE CASCADE,
 FOREIGN KEY (academia_id,usuario_id) REFERENCES vinculos(academia_id,usuario_id)
);

-- Visitas não criam matrícula nem uma ficha fictícia para o interessado.
CREATE TABLE wa_visitas (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 academia_id bigint NOT NULL,
 treinador_id bigint NOT NULL,
 conversa_id bigint NOT NULL,
 inicio timestamptz NOT NULL,
 fim timestamptz NOT NULL CHECK (fim>inicio),
 local text NOT NULL,
 cancelada_em timestamptz,
 FOREIGN KEY (academia_id,conversa_id) REFERENCES wa_conversas(academia_id,id),
 FOREIGN KEY (academia_id,treinador_id) REFERENCES treinadores(academia_id,id)
);
CREATE INDEX wa_visitas_contato ON wa_visitas(academia_id,conversa_id,inicio);
ALTER TABLE agenda_faixas DROP CONSTRAINT agenda_faixas_origem_check,
 ADD CONSTRAINT agenda_faixas_origem_check CHECK (origem IN ('aula','avaliacao','visita'));

CREATE FUNCTION sincronizar_visita_agenda() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP<>'INSERT' THEN
  DELETE FROM agenda_faixas WHERE origem='visita' AND origem_id=OLD.id;
 END IF;
 IF TG_OP<>'DELETE' AND NEW.cancelada_em IS NULL THEN
  INSERT INTO agenda_faixas VALUES ('visita',NEW.id,NEW.academia_id,NEW.treinador_id,tstzrange(NEW.inicio,NEW.fim,'[)'));
 END IF;
 RETURN NULL;
END;
$$;
CREATE TRIGGER visita_agenda AFTER INSERT OR UPDATE OR DELETE ON wa_visitas
 FOR EACH ROW EXECUTE FUNCTION sincronizar_visita_agenda();
COMMIT;
