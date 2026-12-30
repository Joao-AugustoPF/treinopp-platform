package treinos

import (
	"net/http/httptest"
	"testing"
)

func TestEntradaEquipamento(t *testing.T) {
	banco, imagem, tipoInvalido, imagemInvalida, vazio := "Banco", "banco", "banco", "foto", ""
	for _, caso := range []struct {
		entrada entradaEquipamento
		valido  bool
	}{
		{entradaEquipamento{Nome: " Banco ", Tipo: &banco, Imagem: &imagem}, true},
		{entradaEquipamento{Nome: "Sem tipo"}, true},
		{entradaEquipamento{Nome: " "}, false},
		{entradaEquipamento{Nome: "Banco", Tipo: &tipoInvalido}, false},
		{entradaEquipamento{Nome: "Banco", Imagem: &imagemInvalida}, false},
		{entradaEquipamento{Nome: "Banco", Tipo: &vazio}, false},
	} {
		if caso.entrada.valido() != caso.valido {
			t.Errorf("entrada %+v", caso.entrada)
		}
	}
}

func TestFiltrosEquipamentos(t *testing.T) {
	for _, caso := range []struct {
		query  string
		valido bool
	}{
		{"?q=%25&tipos=Barra,Banco&ordem=exercicios", true},
		{"", true}, {"?tipos=Barra,Barra", false}, {"?tipos=", false},
		{"?ordem=abc", false}, {"?ordem=nome&ordem=nome", false},
	} {
		_, _, _, ok := filtrosEquipamentos(httptest.NewRequest("GET", "/"+caso.query, nil))
		if ok != caso.valido {
			t.Errorf("consulta %s", caso.query)
		}
	}
}
