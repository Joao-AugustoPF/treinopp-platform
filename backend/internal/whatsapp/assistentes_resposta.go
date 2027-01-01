package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode"

	"treinopp/backend/internal/ia"
)

var acentos = strings.NewReplacer("á", "a", "à", "a", "ã", "a", "â", "a", "é", "e", "ê", "e", "í", "i", "ó", "o", "õ", "o", "ô", "o", "ú", "u", "ç", "c")
var alertaClinico = regexp.MustCompile(`\b(dor(es)?|doi|doeu|doendo|dolorid\w*|dolorim\w*|doloroso|dolorosa|ardencia|estalo|pontada|fisgada|formig\w*|torci|torcao|inchaco|mal estar|nausea|tont\w*|dormente|isquemia|coracao|ta pegando|esta pegando|(?:ombro|joelho|lombar|coluna|pulso|punho|costas|tornozelo) (?:ta |esta )?(?:ruim|trav\w*|pesad\w*|pegando|estranh\w*)|machuquei|machucad\w*|lesao|lesionei|incomodo|desconforto|desmai\w*|inchad\w*|sangr\w*|enjoo|falta de ar|passando mal|pressao|fratura|inflama\w*|diabet\w*|gestante|gravida|asma|cardiac\w*|hipertens\w*|ansiedade|depress\w*|tendinite|herni\w*|cirurg\w*|remedio|medic\w*|exame|receita|comorbidade|saude|restricao|tratamento|diagnostico|doenca|atestado|suicid\w*)\b`)
var dadosContato = regexp.MustCompile(`(?i)(?:[0-9][ ().+-]*){9}|@|https?://|www[.]|sk-[a-z0-9_-]{10,}|bearer\s`)

func normalizarPedido(texto string) string {
	return strings.Join(strings.FieldsFunc(acentos.Replace(strings.ToLower(texto)), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) }), " ")
}

func contem(texto string, termos ...string) bool {
	for _, t := range termos {
		if strings.Contains(" "+texto+" ", " "+t+" ") {
			return true
		}
	}
	return false
}

func seguroParaCompartilhar(texto string) bool {
	return textoValido(texto) && !alertaClinico.MatchString(normalizarPedido(texto)) && !dadosContato.MatchString(texto) && !markupResposta.MatchString(texto) && !sensivelResposta.MatchString(texto)
}

func encaminhamento(texto string) (proposta, bool) {
	t := normalizarPedido(texto)
	if alertaClinico.MatchString(t) {
		return humano("sensivel", "Atender em privado · avaliar triagem com mapa corporal"), true
	}
	if contem(t, "atendente", "humano", "pessoa", "falar com", "ligar", "sair", "nao quero receber", "nao me envie", "cancelar", "desconto", "reembolso", "alterar plano", "trocar plano", "mudar plano", "matricular", "quero contratar", "trancar", "congelar", "alterar treino", "trocar treino", "mudar treino", "substituir", "trocar exercicio", "ajustar carga", "montar treino", "nova ficha", "novo treino") || sensivelResposta.MatchString(texto) || dadosContato.MatchString(texto) {
		return humano("humano", "Responder pessoalmente"), true
	}
	return proposta{}, false
}

func (e evento) preparar(ctx context.Context, db *sql.DB, inteligencia *ia.Servico) (proposta, error) {
	if e.origem != "entrada" {
		return e.acompanhar(ctx, db)
	}
	t := normalizarPedido(e.entrada)
	if p, ok := encaminhamento(e.entrada); ok {
		return p, nil
	}
	if t == "esquecer preferencias" || t == "apagar memoria" {
		_, err := db.ExecContext(ctx, "DELETE FROM wa_memorias WHERE academia_id=$1 AND usuario_id=$2 AND aluno_id=$3", e.a, e.u, e.aluno)
		return resposta("acompanhamento", "Preferências removidas", "Apaguei as preferências deste atendimento.", e.regras.Acompanhamento), err
	}

	var pendente bool
	err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_acoes_agente WHERE academia_id=$1 AND conversa_id=$2 AND estado IN ('humano','falha') AND usuario_id=$3 AND id<>$4)`, e.a, e.c, e.u, e.id).Scan(&pendente)
	if err != nil {
		return proposta{}, err
	}
	if pendente {
		return proposta{modo: "superada"}, nil
	}
	switch {
	case contem(t, "desanimado", "desanimada", "desmotivado", "desmotivada", "desistir", "sem vontade", "sem motivacao", "parar de treinar", "nao consigo ir", "nao vou mais", "abandonar", "nao tenho tempo", "sem tempo"):
		return resposta("retencao", "Ouvir a dificuldade e combinar o retorno", "O que está dificultando seus treinos? Podemos combinar um horário que funcione melhor para você.", e.regras.Retencao), nil
	case t == "sim" || t == "quero" || t == "sim quero" || t == "sim por favor" || t == "pode ser":
		// Um aceite do convite só consulta horários. A reserva exige CONFIRMAR e o número.
		var convite bool
		err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_acoes_agente q
 JOIN wa_mensagens m ON m.academia_id=q.academia_id AND m.conversa_id=q.conversa_id AND m.chave='agente:'||q.id
 JOIN wa_contexto_assistentes c ON c.academia_id=q.academia_id AND c.usuario_id=q.usuario_id AND c.conversa_id=q.conversa_id AND c.versao=q.versao AND c.geracao=q.geracao
 WHERE q.academia_id=$1 AND q.usuario_id=$2 AND q.conversa_id=$3 AND q.estado='enviada' AND q.dados ? 'convite'
 AND m.estado IN ('enviada','entregue','lida') AND m.ocorrida_em>now()-interval '30 minutes'
 AND m.id=(SELECT id FROM wa_mensagens WHERE academia_id=$1 AND conversa_id=$3 AND id<$4 ORDER BY id DESC LIMIT 1))`, e.a, e.u, e.c, e.m).Scan(&convite)
		if err != nil {
			return proposta{}, err
		}
		if convite {
			return e.oferecer(ctx, db, "", false)
		}
		return humano("recepcao", "Conferir o que o contato deseja confirmar"), nil
	case confirmarOpcao.MatchString(t):
		return e.escolherHorario(ctx, db, int(confirmarOpcao.FindStringSubmatch(t)[1][0]-'1'))
	case contem(t, "remarcar", "reagendar", "trocar horario", "mudar horario"):
		return e.oferecer(ctx, db, turnoPedido(t), true)
	case contem(t, "visita", "visitar", "avaliacao", "agendar", "marcar horario", "horarios disponiveis", "horario disponivel", "conhecer a academia"):
		return e.oferecer(ctx, db, turnoPedido(t), false)
	case turnoPedido(t) != "" && contem(t, "prefiro", "preferencia", "prefiro treinar", "quero treinar"):
		if !e.privado() || !e.regras.Memoria || e.regras.Agenda == "humano" {
			return humano("agenda", "Combinar o turno preferido"), nil
		}
		turno := turnoPedido(t)
		err := e.lembrar(ctx, db, turno, "")
		return resposta("agenda", "Preferência de horário", "Vou priorizar esse turno ao buscar horários. Para apagar, envie ESQUECER PREFERÊNCIAS.", e.regras.Agenda), err
	case t == "facil" || t == "bom" || t == "dificil" || t == "foi facil" || t == "foi bom" || t == "foi dificil":
		return e.avaliarRetorno(ctx, db, strings.TrimPrefix(t, "foi "))
	case contem(t, "progresso", "quantos treinos", "minha evolucao", "minha frequencia"):
		return e.progresso(ctx, db)
	}
	perfil, err := ia.CarregarAtendimento(ctx, db, e.a, e.u, e.agente)
	if err != nil {
		return humano("humano", "Revisar as fontes do agente"), nil
	}
	if perfil.Usa("biblioteca") && e.regras.Recepcao != "humano" {
		p, ok, err := e.biblioteca(ctx, db, t)
		if err != nil || ok {
			return p, err
		}
	}
	if minutos := minutosLivres(t); minutos > 0 || contem(t, "treino", "treinar", "treino de hoje", "ficha", "exercicio", "exercicios", "video", "execucao", "como fazer", "como faco o") {
		return e.treino(ctx, db, t, minutos)
	}
	if e.regras.Recepcao == "humano" {
		return humano("recepcao", "Responder ao contato"), nil
	}
	if t == "oi" || t == "ola" || t == "bom dia" || t == "boa tarde" || t == "boa noite" || t == "menu" {
		return resposta("recepcao", "Dar boas-vindas", "Olá! Sou o assistente virtual. Posso ajudar com planos, aulas, avaliações ou seu treino. Se preferir uma pessoa, envie ATENDENTE.", e.regras.Recepcao), nil
	}
	for _, item := range []struct {
		fonte, titulo string
		termos        []string
	}{
		{"planos", "Planos disponíveis", []string{"planos", "plano", "preco", "precos", "quanto custa", "valores"}},
		{"aulas", "Próximas aulas", []string{"aula", "aulas", "grade de aulas"}},
		{"especialidades", "Especialidades", []string{"especialidades", "modalidades"}},
		{"equipamentos", "Equipamentos", []string{"equipamentos", "aparelhos"}},
		{"espacos", "Espaços", []string{"espacos", "salas"}},
		{"produtos", "Produtos disponíveis", []string{"produtos", "loja"}},
	} {
		if !contem(t, item.termos...) || !perfil.Usa(item.fonte) {
			continue
		}
		refs, err := perfil.Referencias(ctx, db, e.a, e.u, t)
		if err != nil {
			return proposta{}, err
		}
		lista := refs[item.fonte]
		if len(lista) == 0 {
			return humano("recepcao", "Conferir "+strings.ToLower(item.titulo)), nil
		}
		corpo := item.titulo + "\n• " + strings.Join(lista[:min(4, len(lista))], "\n• ")
		convidar := item.fonte == "planos" && e.regras.Agenda != "humano"
		if convidar {
			if e.aluno == 0 {
				corpo += "\nQuer agendar uma visita?"
			} else {
				corpo += "\nQuer agendar uma avaliação?"
			}
		}
		if !seguroParaCompartilhar(corpo) {
			return humano("recepcao", "Conferir informações para o contato"), nil
		}
		p := resposta("recepcao", item.titulo, corpo, e.regras.Recepcao)
		p.dados.Convite = convidar
		return p, nil
	}
	if !e.regras.Rascunhos || inteligencia == nil {
		return humano("recepcao", "Responder à dúvida"), nil
	}
	mensagens, id, err := contextoConversaResposta(ctx, db, e.a, e.c)
	if err != nil || id != e.m {
		return humano("recepcao", "Revisar contexto da conversa"), nil
	}
	sugestao, err := gerarRascunho(ctx, db, inteligencia, e.a, e.u, mensagens, &perfil, e.memoria.resumo())
	if err != nil {
		return humano("recepcao", "Responder pessoalmente · IA indisponível"), nil
	}
	// Uma geração livre nunca é elegível para disparo autônomo.
	return resposta("recepcao", "Revisar resposta da IA", sugestao, "revisar"), nil
}

func turnoPedido(t string) string {
	for _, turno := range []string{"manha", "tarde", "noite"} {
		if contem(t, turno) {
			return turno
		}
	}
	return ""
}

func (e evento) biblioteca(ctx context.Context, db *sql.DB, t string) (proposta, bool, error) {
	rows, err := db.QueryContext(ctx, `SELECT id,versao,titulo,texto,coalesce(video_id,0) FROM ia_materiais
 WHERE academia_id=$1 AND usuario_id=$2 AND atendimento AND tipo IN ('duvida','video') ORDER BY id`, e.a, e.u)
	if err != nil {
		return proposta{}, false, err
	}
	defer rows.Close()
	var p proposta
	for rows.Next() {
		var titulo, texto string
		var d dadosAcao
		if err = rows.Scan(&d.Material, &d.VersaoMaterial, &titulo, &texto, &d.Video); err != nil {
			return proposta{}, false, err
		}
		nome := normalizarPedido(titulo)
		if nome == "" || t != nome && (d.Video == 0 || t != "video "+nome && t != "video de "+nome) {
			continue
		}
		if p.titulo != "" || !seguroParaCompartilhar(texto) {
			return humano("recepcao", "Conferir referência antes de responder"), true, nil
		}
		p = resposta("recepcao", titulo, texto, e.regras.Recepcao)
		p.dados = d
	}
	return p, p.titulo != "", rows.Err()
}

func gerarRascunho(ctx context.Context, db *sql.DB, s *ia.Servico, a, u int64, mensagens []contextoResposta, perfil *ia.PerfilAtendimento, memoria string) (string, error) {
	if s == nil {
		return "", ia.ErrIndisponivel
	}
	dados, err := json.Marshal(mensagens)
	if err != nil {
		return "", ia.ErrInterno
	}
	if perfil != nil {
		if len(mensagens) == 0 {
			return "", ia.ErrEntrada
		}
		dados, err = perfil.Entrada(ctx, db, a, u, mensagens[len(mensagens)-1].Texto, dados, memoria)
		if err != nil {
			return "", err
		}
	}
	texto, err := s.Gerar(ctx, db, a, u, "resposta", instrucaoResposta, string(dados))
	if err != nil {
		return "", err
	}
	texto = strings.TrimSpace(texto)
	if !rascunhoValido(texto) || alertaClinico.MatchString(normalizarPedido(texto)) {
		return "", ia.ErrProvedor
	}
	return texto, nil
}

func rascunhoDaConversa(ctx context.Context, db *sql.DB, s *ia.Servico, a, u, c int64, mensagens []contextoResposta) (string, error) {
	var agente string
	var m memoria
	err := db.QueryRowContext(ctx, `SELECT coalesce(c.agente_id::text,''),coalesce(mem.turno,''),coalesce(mem.retorno,'')
 FROM wa_contexto_assistentes c LEFT JOIN wa_memorias mem ON mem.academia_id=c.academia_id AND mem.usuario_id=c.usuario_id AND mem.aluno_id=c.aluno_id AND c.consentido AND c.pode_treinar AND c.regras->>'memoria'='true'
 WHERE c.academia_id=$1 AND c.usuario_id=$2 AND c.conversa_id=$3 AND c.ativo AND c.pode_responder`, a, u, c).Scan(&agente, &m.Turno, &m.Retorno)
	if errors.Is(err, sql.ErrNoRows) {
		return gerarRascunho(ctx, db, s, a, u, mensagens, nil, "")
	}
	if err != nil {
		return "", ia.ErrInterno
	}
	perfil, err := ia.CarregarAtendimento(ctx, db, a, u, agente)
	if err != nil {
		return "", err
	}
	return gerarRascunho(ctx, db, s, a, u, mensagens, &perfil, m.resumo())
}

func (e evento) progresso(ctx context.Context, db *sql.DB) (proposta, error) {
	if !e.privado() || e.regras.Acompanhamento == "humano" {
		return humano("acompanhamento", "Revisar progresso com o aluno"), nil
	}
	var feitos, anterior int
	err := db.QueryRowContext(ctx, `SELECT count(*) FILTER(WHERE concluido_em>=now()-interval '30 days'),count(*) FILTER(WHERE concluido_em<now()-interval '30 days')
 FROM treinos WHERE academia_id=$1 AND aluno_id=$2 AND concluido_em BETWEEN now()-interval '60 days' AND now()`, e.a, e.aluno).Scan(&feitos, &anterior)
	if err != nil {
		return proposta{}, err
	}
	p := resposta("acompanhamento", "Progresso individual", fmt.Sprintf("Treinos concluídos nos últimos 30 dias: %d. Nos 30 dias anteriores: %d.", feitos, anterior), e.regras.Acompanhamento)
	p.dados.Privado = true
	return p, nil
}
