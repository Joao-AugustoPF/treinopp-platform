package ia

import (
	"encoding/json"
	"errors"
	"reflect"
	"strings"
	"testing"
)

func TestPedidoPreservaContextoSobLimiteDeBytes(t *testing.T) {
	fonte := func(nome string) fonteChat {
		return fonteChat{Fonte: nome, Itens: []string{"resultado importante", strings.Repeat("Índice <>&", 250), strings.Repeat("Índice <>&", 250)}}
	}
	p := pedidoIA{Pedido: "Compare os itens.", Conhecimento: strings.Repeat("ação", 300),
		Historico: []turno{{Pedido: "Mais antigo", Resposta: strings.Repeat("a", 4000)}},
		Fontes:    []fonteChat{fonte("exercicios"), fonte("modelos")}}
	raw, err := p.serializar()
	if err != nil || len(raw) > 16384 {
		t.Fatalf("pedido com %d bytes, erro %v", len(raw), err)
	}
	var recebido pedidoIA
	if err = json.Unmarshal(raw, &recebido); err != nil {
		t.Fatal(err)
	}
	if len(recebido.Historico) != 0 || !reflect.DeepEqual(recebido.Fontes, p.Fontes) || len(recebido.Fontes) != 2 || recebido.Conhecimento != p.Conhecimento || recebido.Pedido != p.Pedido {
		t.Fatal("o contexto enviado divergiu da entrega")
	}
	for _, f := range recebido.Fontes {
		if len(f.Itens) == 0 || f.Itens[0] != "resultado importante" {
			t.Fatal("perdeu o primeiro resultado", f.Fonte)
		}
	}
	p.Anterior = strings.Repeat("<", 4000)
	if _, err = p.serializar(); !errors.Is(err, ErrEntrada) {
		t.Fatal("aceitou pedido que não cabe nem sem histórico")
	}
}

func TestAgenteComConhecimento(t *testing.T) {
	a := agente{Nome: "Acompanhamento", Instrucoes: "Resuma o mês", Fontes: []string{"modelos", "treinos", "aulas", "produtos"}}
	for _, tc := range []struct {
		conhecimento string
		valido       bool
	}{
		{"", true}, {strings.Repeat("á", 2000), true}, {strings.Repeat("á", 2001), false},
		{" ", false}, {"aluno@example.org", false}, {"(11) 99999-1010", false},
	} {
		a.Conhecimento = tc.conhecimento
		if a.valido() != tc.valido {
			t.Errorf("validação incorreta para entrada de tamanho %d", len(tc.conhecimento))
		}
	}
}

func TestCatalogoOrdenaTermosDistintosSemAcentos(t *testing.T) {
	termos := termosDoPedido("Quais exercícios para bíceps, BICEPS e glúteos com barra?")
	if !reflect.DeepEqual(termos, []string{"biceps", "gluteos", "barra"}) {
		t.Fatal(termos)
	}
	if len(termosDoPedido(strings.Repeat("agachamento ", 500))) != 1 {
		t.Fatal("termos repetidos")
	}
}
