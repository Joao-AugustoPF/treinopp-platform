package caixa

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEntradaDespesa(t *testing.T) {
	valida := despesaEntrada{Data: "2024-02-29", Categoria: "Aluguel", Descricao: "Sala", Valor: 123}
	if !entradaValida(valida, "chave") {
		t.Fatal("entrada válida rejeitada")
	}
	for _, alterar := range []func(*despesaEntrada){
		func(e *despesaEntrada) { e.Data = "2025-02-29" },
		func(e *despesaEntrada) { e.Categoria = " " },
		func(e *despesaEntrada) { e.Descricao = strings.Repeat("a", 501) },
		func(e *despesaEntrada) { e.Valor = 0 },
		func(e *despesaEntrada) { e.Valor = 9007199254740992 },
	} {
		e := valida
		alterar(&e)
		if entradaValida(e, "chave") {
			t.Errorf("entrada inválida aceita: %+v", e)
		}
	}
	if entradaValida(valida, "") {
		t.Fatal("chave ausente aceita")
	}
}

func TestMesEPaginasSemIdentidade(t *testing.T) {
	for _, q := range []string{"", "?mes=2025-1", "?mes=2025-13", "?mes=2025-01&mes=2025-02"} {
		w := httptest.NewRecorder()
		if _, ok := mesValido(w, httptest.NewRequest("GET", "/caixa"+q, nil)); ok || w.Code != 400 {
			t.Errorf("mês aceito: %s", q)
		}
	}
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, path := range []string{"/v1/academias/1/caixa", "/v1/academias/1/despesas"} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != 401 {
			t.Errorf("%s: %d", path, w.Code)
		}
	}
}
