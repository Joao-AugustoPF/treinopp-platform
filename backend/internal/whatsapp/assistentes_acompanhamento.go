package whatsapp

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"
)

// Não abra uma nova conversa, nem substitua as automações oficiais de
// inatividade. Fora da janela o caso aparece no resumo interno do treinador.
const proximosContatos = `WITH autorizados AS (
 SELECT c.academia_id,c.usuario_id,c.conversa_id,c.aluno_id,c.versao,c.geracao,c.regras,c.alterada_em,
 g.fuso,m.id AS mensagem_id,coalesce(ativ.ultima_atividade,al.criado_em) AS atividade
 FROM wa_contexto_assistentes c JOIN academias g ON g.id=c.academia_id
 JOIN alunos al ON al.academia_id=c.academia_id AND al.id=c.aluno_id
 JOIN atividade_alunos ativ ON ativ.academia_id=c.academia_id AND ativ.aluno_id=c.aluno_id
 JOIN LATERAL(SELECT id,tipo FROM wa_mensagens WHERE academia_id=c.academia_id AND conversa_id=c.conversa_id AND direcao='entrada'
 ORDER BY ocorrida_em DESC,id DESC LIMIT 1) m ON true
 WHERE c.ativo AND c.consentido AND c.pode_treinar AND c.pode_responder AND m.tipo='texto'
 AND extract(hour FROM $1::timestamptz AT TIME ZONE g.fuso) BETWEEN 8 AND 19
 AND NOT EXISTS(SELECT 1 FROM wa_acoes_agente q WHERE q.academia_id=c.academia_id AND q.conversa_id=c.conversa_id AND q.id<>$2 AND
 (q.estado IN ('humano','revisar','fila','falha','processando','enviando') OR
 (q.origem<>'entrada' AND q.criada_em>now()-interval '24 hours')))
), fatos AS (
 SELECT c.*,f.origem,f.chave FROM autorizados c CROSS JOIN LATERAL(
 SELECT 'conclusao' AS origem,'conclusao:'||t.id AS chave,1 AS prioridade FROM treinos t WHERE t.academia_id=c.academia_id AND t.aluno_id=c.aluno_id
 AND t.concluido_em BETWEEN greatest(c.alterada_em,now()-interval '12 hours') AND now()-interval '5 minutes'
 AND c.regras->>'acompanhamento'<>'humano'
 UNION ALL SELECT 'lembrete','lembrete:'||av.id||':'||extract(epoch FROM av.inicio),2 FROM avaliacoes av WHERE av.academia_id=c.academia_id
 AND av.aluno_id=c.aluno_id AND av.cancelada_em IS NULL AND av.inicio BETWEEN now()+interval '1 hour' AND now()+interval '24 hours'
 AND c.regras->>'agenda'<>'humano'
 UNION ALL SELECT 'ausencia','ausencia:'||c.aluno_id||':'||extract(epoch FROM c.atividade),3
 WHERE (now() AT TIME ZONE c.fuso)::date-(c.atividade AT TIME ZONE c.fuso)::date>=(c.regras->>'dias')::int AND c.regras->>'retencao'<>'humano'
 AND NOT EXISTS(SELECT 1 FROM wa_automacoes au WHERE au.academia_id=c.academia_id AND au.configuracao->'inatividade'->>'ativa'='true')
 ORDER BY prioridade,chave LIMIT 1
 ) f
)`

func AcompanharAlunos(ctx context.Context, db *sql.DB) (int, error) {
	return prepararContatos(ctx, db, time.Now())
}

func prepararContatos(ctx context.Context, db *sql.DB, agora time.Time) (int, error) {
	res, err := db.ExecContext(ctx, proximosContatos+` INSERT INTO wa_acoes_agente(academia_id,usuario_id,conversa_id,mensagem_id,versao,geracao,origem,chave)
 SELECT academia_id,usuario_id,conversa_id,mensagem_id,versao,geracao,origem,chave FROM fatos f
 WHERE NOT EXISTS(SELECT 1 FROM wa_acoes_agente q WHERE q.academia_id=f.academia_id AND q.chave=f.chave)
 ORDER BY academia_id,conversa_id LIMIT 50 ON CONFLICT DO NOTHING`, agora, 0)
	if err != nil {
		return 0, err
	}
	n, err := res.RowsAffected()
	return int(n), err
}

func (e evento) acompanhar(ctx context.Context, db *sql.DB) (proposta, error) {
	if !e.privado() {
		return proposta{modo: "superada"}, nil
	}
	var p proposta
	switch e.origem {
	case "conclusao":
		p = resposta("acompanhamento", "Pedir retorno após o treino", "Como foi o treino de hoje? Responda FÁCIL, BOM ou DIFÍCIL. Se preferir conversar, envie ATENDENTE.", e.regras.Acompanhamento)
	case "lembrete":
		var horario string
		err := db.QueryRowContext(ctx, `SELECT to_char(av.inicio AT TIME ZONE g.fuso,'DD/MM HH24:MI') FROM avaliacoes av JOIN academias g ON g.id=av.academia_id
  WHERE av.academia_id=$1 AND av.aluno_id=$2 AND 'lembrete:'||av.id||':'||extract(epoch FROM av.inicio)=$3 AND av.inicio>now() AND av.cancelada_em IS NULL`, e.a, e.aluno, e.chave).Scan(&horario)
		if errors.Is(err, sql.ErrNoRows) {
			return proposta{modo: "superada"}, nil
		}
		if err != nil {
			return proposta{}, err
		}
		p = resposta("agenda", "Lembrar avaliação", "Sua avaliação está agendada para "+horario+" (horário local). Se precisar mudar, envie REMARCAR.", e.regras.Agenda)
	case "ausencia":
		p = resposta("retencao", "Retomar contato após ausência", "Como está sua rotina? Podemos combinar um horário para você voltar a treinar.", "revisar")
	default:
		return proposta{}, errDados
	}
	p.dados.Privado = true
	return p, nil
}

func (e evento) avaliarRetorno(ctx context.Context, db *sql.DB, retorno string) (proposta, error) {
	var solicitado bool
	err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_acoes_agente q JOIN wa_mensagens m ON m.academia_id=q.academia_id AND m.chave='agente:'||q.id
 WHERE q.academia_id=$1 AND q.usuario_id=$2 AND q.conversa_id=$3 AND q.origem='conclusao' AND q.estado='enviada'
 AND m.id=(SELECT id FROM wa_mensagens WHERE academia_id=$1 AND conversa_id=$3 AND id<$4 ORDER BY id DESC LIMIT 1))`, e.a, e.u, e.c, e.m).Scan(&solicitado)
	if err != nil {
		return proposta{}, err
	}
	if !e.privado() || !solicitado || e.regras.Acompanhamento == "humano" {
		return humano("acompanhamento", "Conferir o retorno do aluno"), nil
	}
	if err = e.lembrar(ctx, db, "", retorno); err != nil {
		return proposta{}, err
	}
	if retorno == "dificil" || retorno == "facil" {
		titulo := "Rever intensidade · treino " + strings.NewReplacer("dificil", "difícil", "facil", "fácil").Replace(retorno)
		return humano("acompanhamento", titulo), nil
	}
	return resposta("acompanhamento", "Agradecer o retorno", "Obrigado por contar como foi seu treino!", e.regras.Acompanhamento), nil
}
