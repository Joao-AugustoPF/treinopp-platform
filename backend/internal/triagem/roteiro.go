package triagem

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"treinopp/backend/internal/ia"
)

// A IA escolhe entre perguntas revisadas. Texto livre do modelo nunca vai ao aluno.
var extras = map[string]Pergunta{
	"equipamentos": pergunta("equipamentos", "Com o que prefere treinar?", "maquinas|Máquinas", "pesos_livres|Pesos livres", "corpo|Peso do corpo", "variado|Um pouco de tudo"),
	"formato":      pergunta("formato", "Qual estilo de treino prefere?", "circuito|Circuito", "series|Séries com pausas", "variado|Variar a cada sessão", "sem_preferencia|Ainda não sei"),
	"barreira":     pergunta("barreira", "O que mais atrapalha sua rotina?", "tempo|Falta de tempo", "monotonia|Treinos repetitivos", "organizacao|Organização", "nenhuma|Nada por enquanto"),
	"apoio":        pergunta("apoio", "Em que quer mais ajuda do treinador?", "tecnica|Aprender os movimentos", "ritmo|Encontrar meu ritmo", "regularidade|Manter a regularidade", "progressao|Acompanhar minha evolução"),
	"agenda":       pergunta("agenda", "Como vai distribuir os dias de treino?", "seguidos|Em dias seguidos", "alternados|Em dias alternados", "variaveis|Depende da semana"),
}

const instrucoes = `Escolha as duas perguntas mais úteis para personalizar o treino deste aluno, em ordem de importância. Opções: equipamentos (preferência de material), formato (estilo da sessão), barreira (dificuldades de rotina), apoio (como o treinador pode ajudar), agenda (distribuição dos dias). Considere o objetivo, o tempo e o histórico de treino. Responda com um array JSON de dois identificadores diferentes e nada mais.`

func escolher(texto string) (string, string) {
	var ids []string
	if json.Unmarshal([]byte(texto), &ids) != nil || len(ids) != 2 || ids[0] == ids[1] || extras[ids[0]].ID == "" || extras[ids[1]].ID == "" {
		return "", ""
	}
	return ids[0], ids[1]
}

// A reserva é consumida antes da chamada, sem manter uma transação aberta no provedor.
// Na indisponibilidade ou em caso de resposta inválida o roteiro local continua.
func (f *Ficha) Complementar(ctx context.Context, db *sql.DB, s *ia.Servico) error {
	r := f.Respostas
	if f.Estado != "aberta" || r["duracao"] == "" || r["saude"] != "" || r["consentimento"] != "sim" {
		return nil
	}
	if r["roteiro"] == "processando" {
		if f.AtualizadaEm != nil && time.Since(*f.AtualizadaEm) < 30*time.Second {
			return ErrVersao
		}
		return f.finalizarRoteiro(ctx, db, "", "")
	}
	if r["roteiro"] != "solicitado" {
		return nil
	}
	var autorizado bool
	var versao int64
	err := db.QueryRowContext(ctx, `UPDATE triagens_treino t SET respostas=jsonb_set(respostas,'{roteiro}','"processando"'),versao=versao+1,atualizada_em=now()
 WHERE academia_id=$1 AND aluno_id=$2 AND versao=$3 AND estado='aberta' AND expira_em>now() AND respostas->>'roteiro'='solicitado'
 RETURNING versao, EXISTS(SELECT 1 FROM wa_equipe e JOIN alunos a ON a.academia_id=e.academia_id AND a.id=t.aluno_id
 WHERE e.academia_id=t.academia_id AND e.usuario_id=t.autor_id AND a.status='ativo' AND (e.admin OR e.treinador_id=a.treinador_id))
 AND (modo<>'whatsapp' OR EXISTS(SELECT 1 FROM triagem_canais c WHERE c.academia_id=t.academia_id AND c.conversa_id=t.conversa_id AND c.aluno_id=t.aluno_id AND c.responsavel_id=t.autor_id))`, f.Academia, f.Aluno, f.Versao).Scan(&versao, &autorizado)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrVersao
	}
	if err != nil {
		return err
	}
	f.Versao = versao
	prefs := f.Preferencias()
	prefs["objetivo"] = r["objetivo"]
	prefs["nivel"] = r["nivel"]
	prefs["diasPorSemana"] = r["frequencia"]
	entrada, err := json.Marshal(prefs)
	if err != nil {
		return err
	}
	limite, cancelar := context.WithTimeout(ctx, 5*time.Second)
	defer cancelar()
	var primeira, segunda string
	if autorizado && s != nil {
		texto, erroIA := s.Gerar(limite, db, f.Academia, f.Autor, "treino", instrucoes, string(entrada))
		if erroIA == nil {
			primeira, segunda = escolher(texto)
		}
	}
	gravar, encerrar := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Second)
	defer encerrar()
	return f.finalizarRoteiro(gravar, db, primeira, segunda)
}

func (f *Ficha) finalizarRoteiro(ctx context.Context, db *sql.DB, primeira, segunda string) error {
	f.Respostas["roteiro"] = "padrao"
	if primeira != "" {
		f.Respostas["roteiro"] = "personalizado"
		f.Respostas["extra1"] = primeira
		f.Respostas["extra2"] = segunda
	}
	return f.salvar(ctx, db)
}
