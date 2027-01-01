package whatsapp

import (
	"strings"
	"testing"
)

func TestNenhumaAutonomiaParaSinaisDeRisco(t *testing.T) {
	for _, caso := range []struct{ entrada, categoria string }{
		{"Tô com dor no ombro e só tenho 30 minutos", "sensivel"},
		{"Meu ombro tá pegando, quero ver o treino", "sensivel"},
		{"Joelho ruim hoje", "sensivel"},
		{"Estou dolorido. Cadê o vídeo?", "sensivel"},
		{"Dói quando eu faço esse exercício", "sensivel"},
		{"Senti formigamento no braço", "sensivel"},
		{"Minha pressão caiu", "sensivel"},
		{"Me machuquei. Tem vídeo?", "sensivel"},
		{"Tenho uma lesão no joelho, quero agendar", "sensivel"},
		{"Quero falar com um atendente", "humano"},
		{"Quero trocar plano", "humano"},
		{"Preciso de desconto", "humano"},
		{"Quero cancelar minha matrícula", "humano"},
		{"Tenho um PIX a pagar", "humano"},
	} {
		p, ok := encaminhamento(caso.entrada)
		if !ok || p.modo != "humano" || p.texto != "" || p.categoria != caso.categoria {
			t.Errorf("classificação incorreta para %q", caso.entrada)
		}
	}
	if p, ok := encaminhamento("Quais os horários da avaliação?"); ok {
		t.Fatal(p)
	}
}

func TestMinutosEOpcoesSemAmbiguidade(t *testing.T) {
	for texto, esperado := range map[string]int{"Tenho meia hora": 30, "Só consigo treinar 25min": 25, "Hoje só tenho 30 minutos.": 30, "Como faço o exercício 2?": 0} {
		if n := minutosLivres(normalizarPedido(texto)); n != esperado {
			t.Fatal(texto, n)
		}
	}
	passos := []passoTreino{{nome: "Supino reto"}, {nome: "Supino inclinado"}, {nome: "Extensão de quadril"}}
	for texto, esperado := range map[string]int{"Vídeo 2": 1, "vídeo 0": -1, "Como fazer supino?": -1, "Vídeo extensão": 2, "Como fazer supino reto": 0, "Vídeo 14": -1} {
		if n := selecionarPasso(normalizarPedido(texto), passos); n != esperado {
			t.Fatal(texto, n)
		}
	}
	for _, pedido := range []string{"confirmar", "2", "não confirmar 1", "confirmar 1 ou 2", "confirmar 4"} {
		if confirmarOpcao.MatchString(normalizarPedido(pedido)) {
			t.Errorf("confirmou %q", pedido)
		}
	}
}

func TestTextoDeFichaPassaPorRevisaoDeConteudo(t *testing.T) {
	if !seguroParaCompartilhar("Supino reto · 3 × 10 · 5 kg · 60 s de descanso") {
		t.Fatal("descrição de treino válida")
	}
	for _, texto := range []string{"https://exemplo.invalid", "exemplo@example.org", "exame arquivado", "11999990000", "tratar a dor", strings.Repeat("a", 4097)} {
		if seguroParaCompartilhar(texto) {
			t.Fatal("conteúdo inadequado")
		}
	}
}
