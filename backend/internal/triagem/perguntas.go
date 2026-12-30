// Package triagem conduz a mesma entrevista no balcão, no link e no WhatsApp.
package triagem

import (
	"strconv"
	"strings"
)

type Opcao struct {
	Valor  string `json:"valor"`
	Rotulo string `json:"rotulo"`
}
type Pergunta struct {
	Ponto  *Ponto  `json:"ponto,omitempty"`
	Figura string  `json:"figura,omitempty"`
	ID     string  `json:"id"`
	Texto  string  `json:"texto"`
	Opcoes []Opcao `json:"opcoes"`
}

func pergunta(id, texto string, escolhas ...string) Pergunta {
	p := Pergunta{ID: id, Texto: texto}
	for _, escolha := range escolhas {
		valor, rotulo, _ := strings.Cut(escolha, "|")
		p.Opcoes = append(p.Opcoes, Opcao{valor, rotulo})
	}
	return p
}

func (f *Ficha) perguntas() []Pergunta {
	r := f.Respostas
	consentimento := "Autoriza a academia a guardar suas respostas de saúde para a equipe de treino e usar suas preferências e faixa etária com IA?"
	if f.Idade < 18 {
		consentimento = "Com o responsável presente, " + strings.ToLower(consentimento[:1]) + consentimento[1:]
	}
	if f.Modo == "whatsapp" {
		consentimento += " A conversa fica no WhatsApp. Se preferir um link privado, recuse e peça à equipe."
	}
	ps := []Pergunta{
		pergunta("consentimento", consentimento, "sim|Autorizo", "nao|Não autorizo"),
		pergunta("objetivo", "Qual é seu objetivo principal?", "forca|Força", "hipertrofia|Ganho muscular", "condicionamento|Condicionamento", "resistencia|Resistência", "mobilidade|Mobilidade", "geral|Bem-estar"),
		pergunta("nivel", "Qual é seu nível de treino?", "iniciante|Iniciante", "intermediario|Intermediário", "avancado|Avançado"),
	}
	if r["nivel"] == "iniciante" {
		ps = append(ps, pergunta("experiencia", "Você já treinou antes?", "primeira_vez|É minha primeira vez", "retorno|Estou voltando"))
	} else {
		ps = append(ps, pergunta("experiencia", "Como está sua rotina?", "regular|Treino regularmente", "ocasional|Treino de vez em quando", "retorno|Estou voltando"))
	}
	if r["experiencia"] == "retorno" {
		ps = append(ps, pergunta("pausa", "Quanto tempo ficou sem treinar?", "semanas|Menos de um mês", "meses|De 1 a 6 meses", "longa|Mais de 6 meses"))
	}
	if f.Idade >= 60 {
		ps = append(ps, pergunta("autonomia", "O que quer melhorar no dia a dia?", "equilibrio|Equilíbrio", "disposicao|Disposição", "autonomia|Autonomia", "outro|Outro"))
	}
	if r["objetivo"] == "forca" || r["objetivo"] == "hipertrofia" {
		ps = append(ps, pergunta("foco", "Onde quer dar mais ênfase?", "corpo_inteiro|Corpo inteiro", "superiores|Membros superiores", "inferiores|Membros inferiores"))
	}
	ps = append(ps,
		pergunta("frequencia", "Quantos dias por semana pode treinar?", "1|1 dia", "2|2 dias", "3|3 dias", "4|4 dias", "5|5 dias", "6|6 dias", "7|7 dias"),
		pergunta("duracao", "Quanto tempo tem por treino?", "20|20 minutos", "30|30 minutos", "45|45 minutos", "60|Uma hora", "90|Uma hora e meia"))
	for _, chave := range []string{"extra1", "extra2"} {
		if p, ok := extras[r[chave]]; ok {
			ps = append(ps, p)
		}
	}
	ps = append(ps, pergunta("saude", "Tem alguma doença ou comorbidade?", "nao|Não", "sim|Sim", "conversar|Prefiro falar com a equipe"))
	if r["saude"] == "sim" {
		ps = append(ps, pergunta("condicao", "Qual tipo de condição?", "cardiaca|Cardiovascular", "respiratoria|Respiratória", "metabolica|Metabólica", "outra|Outra", "varias|Mais de uma", "conversar|Prefiro falar com a equipe"))
	}
	ps = append(ps, pergunta("dor", "Quer marcar dor, rigidez ou outra sensação no corpo?", "nao|Não", "sim|Sim", "conversar|Prefiro falar com a equipe"))
	if r["dor"] == "sim" {
		ps = f.mapa(ps)
	}
	ps = append(ps, pergunta("restricao", "Recebeu orientação profissional para evitar algum exercício ou esforço?", "nao|Não", "sim|Sim", "conversar|Preciso conversar"))
	if r["restricao"] == "sim" {
		ps = append(ps, pergunta("evitar", "O que precisa evitar?", "impacto|Impacto", "carga|Cargas", "movimento|Um movimento específico", "outra|Outra orientação"))
	}
	return ps
}

func (f *Ficha) Proxima() *Pergunta {
	if f.Estado != "aberta" {
		return nil
	}
	for _, p := range f.perguntas() {
		if f.Respostas[p.ID] == "" {
			return &p
		}
	}
	return nil
}

type Resumo struct {
	Campo    string `json:"campo"`
	Resposta string `json:"resposta"`
}

func (f *Ficha) Resumo() []Resumo {
	var lista []Resumo
	rotulos := map[string]string{
		"objetivo": "Objetivo", "nivel": "Nível", "experiencia": "Rotina", "pausa": "Pausa", "autonomia": "Prioridade",
		"foco": "Foco", "frequencia": "Por semana", "duracao": "Por treino", "saude": "Doença ou comorbidade",
		"condicao": "Condição", "dor": "Sensações", "restricao": "Restrição profissional", "evitar": "Evitar",
		"equipamentos": "Materiais", "formato": "Estilo", "barreira": "Dificuldade", "apoio": "Apoio", "agenda": "Dias",
	}
	for _, p := range f.perguntas() {
		if rotulos[p.ID] == "" {
			continue
		}
		for _, o := range p.Opcoes {
			if f.Respostas[p.ID] == o.Valor {
				lista = append(lista, Resumo{rotulos[p.ID], o.Rotulo})
			}
		}
	}
	return lista
}
func (f *Ficha) Revisao() bool {
	return f.Idade < 18 || f.Respostas["saude"] != "nao" || f.Respostas["dor"] != "nao" || f.Respostas["restricao"] != "nao"
}
func (f *Ficha) Frequencia() int { n, _ := strconv.Atoi(f.Respostas["frequencia"]); return n }

// Lista fechada. O provedor não recebe o formulário nem os motivos da revisão.
func (f *Ficha) Preferencias() map[string]string {
	faixa := "adulto"
	if f.Idade < 18 {
		faixa = "menor"
	} else if f.Idade >= 60 {
		faixa = "60+"
	}
	p := map[string]string{"faixaEtaria": faixa, "minutosPorTreino": f.Respostas["duracao"]}
	for _, k := range []string{"experiencia", "pausa", "foco", "autonomia", "equipamentos", "formato", "barreira", "apoio", "agenda"} {
		if v := f.Respostas[k]; v != "" {
			p[k] = v
		}
	}
	return p
}
