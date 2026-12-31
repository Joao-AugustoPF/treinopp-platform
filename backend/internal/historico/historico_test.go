package historico

import (
	"testing"

	"treinopp/backend/internal/triagem"
)

func TestDecodificarAvaliacao(t *testing.T) {
	item := registro{Tipo: "avaliacao"}
	err := decodificarRegistro(&item, 0, []byte(`[{"tipo":"weight","valor":72.5,"unidade":"kg"}]`))
	if err != nil || len(item.Metricas) != 1 || item.Metricas[0] != (metrica{"weight", 72.5, "kg"}) {
		t.Fatalf("medidas inválidas: %v, %v", item.Metricas, err)
	}
	if err := decodificarRegistro(&item, 0, []byte(`[{"valor":"inválido"}]`)); err == nil {
		t.Fatal("medida inválida aceita")
	}
}

func TestDecodificarTriagem(t *testing.T) {
	item := registro{Tipo: "triagem"}
	err := decodificarRegistro(&item, 25, []byte(`{"consentimento":"sim","objetivo":"geral","dor":"sim","regiao1":"knees","lado1":"esquerdo","sensacao1":"dor","intensidade1":"leve","momento1":"em repouso","confirmar1":"sim","token":"segredo"}`))
	if err != nil || len(item.Pontos) != 1 || item.Pontos[0].Local != "Joelho" || item.Pontos[0].Sensacao != "Dor" {
		t.Fatalf("regiões inválidas: %v, %v", item.Pontos, err)
	}
	if len(item.Respostas) == 0 || item.Respostas[0] != (triagem.Resumo{Campo: "Objetivo", Resposta: "Bem-estar"}) {
		t.Fatalf("resumo inválido: %v", item.Respostas)
	}
	for _, resposta := range item.Respostas {
		if resposta.Campo == "token" || resposta.Resposta == "segredo" {
			t.Fatal("campo fora do roteiro exposto")
		}
	}
	if err := decodificarRegistro(&item, 25, []byte(`{"dor":42}`)); err == nil {
		t.Fatal("triagem inválida aceita")
	}
}
