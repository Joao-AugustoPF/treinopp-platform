package triagem

import (
	"strconv"
	"strings"
)

const limitePontos = 6

var regioes = pergunta("", "",
	"head|Cabeça", "neck|Pescoço", "trapezius|Trapézio", "deltoids|Ombro", "chest|Peitoral",
	"biceps|Bíceps", "triceps|Tríceps", "forearm|Antebraço", "hands|Mão e punho",
	"abs|Abdômen", "obliques|Oblíquos", "upper-back|Dorsais", "lower-back|Lombar",
	"gluteal|Glúteos", "adductors|Adutores", "quadriceps|Quadríceps", "hamstring|Posterior da coxa",
	"knees|Joelho", "tibialis|Canela", "calves|Panturrilha", "ankles|Tornozelo", "feet|Pé",
	"outro|Outra região")

var lados = pergunta("", "", "esquerdo|Lado esquerdo", "direito|Lado direito", "ambos|Ambos os lados", "centro|Centro")

var sensacoes = pergunta("", "", "dor|Dor", "rigidez|Rigidez", "formigamento|Formigamento", "fraqueza|Fraqueza",
	"limitacao|Movimento limitado", "cansaco|Cansaço", "desconforto|Desconforto", "inchaco|Inchaço", "instabilidade|Instabilidade", "caibra|Cãibra", "outro|Outra sensação")

type Ponto struct {
	Regiao      string `json:"regiao"`
	Local       string `json:"local"`
	Lado        string `json:"lado"`
	Sensacao    string `json:"sensacao"`
	Intensidade string `json:"intensidade"`
	Momento     string `json:"momento"`
}

func (p Pergunta) rotulo(valor string) string {
	for _, op := range p.Opcoes {
		if op.Valor == valor {
			return op.Rotulo
		}
	}
	return ""
}

func (f *Ficha) ponto(n string) Ponto {
	r := f.Respostas
	return Ponto{Regiao: r["regiao"+n], Local: regioes.rotulo(r["regiao"+n]), Lado: r["lado"+n],
		Sensacao: sensacoes.rotulo(r["sensacao"+n]), Intensidade: r["intensidade"+n], Momento: r["momento"+n]}
}

func (f *Ficha) Pontos() []Ponto {
	var pontos []Ponto
	for i := 1; i <= limitePontos; i++ {
		n := strconv.Itoa(i)
		if f.Respostas["confirmar"+n] != "sim" {
			break
		}
		pontos = append(pontos, f.ponto(n))
	}
	return pontos
}

func (f *Ficha) mapa(ps []Pergunta) []Pergunta {
	for i := 1; i <= limitePontos; i++ {
		n := strconv.Itoa(i)
		ponto := f.ponto(n)
		local := ponto.Local + " · " + strings.ToLower(lados.rotulo(ponto.Lado))
		confirmar := "É aqui que sente isso?"
		if ponto.Sensacao == "Dor" {
			confirmar = "É aqui que dói?"
		}
		ps = append(ps,
			Pergunta{ID: "regiao" + n, Texto: "Em qual região?", Opcoes: regioes.Opcoes, Figura: f.Respostas["figura"]},
			Pergunta{ID: "lado" + n, Texto: ponto.Local + " · Qual lado do seu corpo?", Opcoes: lados.Opcoes},
			Pergunta{ID: "sensacao" + n, Texto: "O que sente nessa região?", Opcoes: sensacoes.Opcoes},
			pergunta("intensidade"+n, "Qual a intensidade?", "leve|Leve", "moderada|Moderada", "forte|Forte", "variável|Varia"),
			pergunta("momento"+n, "Quando percebe isso?", "durante o treino|Durante o treino", "após o treino|Depois do treino", "em repouso|Em repouso", "ao se movimentar|Em alguns movimentos", "sempre|O tempo todo"),
		)
		if f.Modo == "whatsapp" {
			confirmar += " " + local + " · " + strings.ToLower(ponto.Sensacao) + " " + ponto.Intensidade + " · " + ponto.Momento
		}
		p := pergunta("confirmar"+n, confirmar, "sim|Sim, confirmar", "corrigir|Corrigir marcação")
		p.Ponto = &ponto
		p.Figura = f.Respostas["figura"]
		ps = append(ps, p)
		if i == limitePontos {
			break
		}
		ps = append(ps, pergunta("mais"+n, "Quer marcar outra região?", "nao|Não, continuar", "sim|Sim, marcar outra"))
		if f.Respostas["mais"+n] != "sim" {
			break
		}
	}
	return ps
}

type Selecao struct {
	Lado   string `json:"lado,omitempty"`
	Figura string `json:"figura,omitempty"`
}

func (f *Ficha) registrarMapa(id, valor string, m Selecao) error {
	if strings.HasPrefix(id, "confirmar") && valor == "corrigir" {
		n := strings.TrimPrefix(id, "confirmar")
		for _, chave := range []string{"regiao", "lado", "sensacao", "intensidade", "momento", "confirmar"} {
			delete(f.Respostas, chave+n)
		}
		return nil
	}
	if m.Figura != "" || m.Lado != "" {
		if !strings.HasPrefix(id, "regiao") || lados.rotulo(m.Lado) == "" || (m.Figura != "masculino" && m.Figura != "feminino") {
			return ErrEntrada
		}
		f.Respostas["figura"] = m.Figura
		f.Respostas["lado"+strings.TrimPrefix(id, "regiao")] = m.Lado
	}
	f.Respostas[id] = valor
	return nil
}
