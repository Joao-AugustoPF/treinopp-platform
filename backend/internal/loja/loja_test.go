package loja

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestBuscaContaCaracteres(t *testing.T) {
	if !buscaValida(strings.Repeat("á", 160)) || buscaValida(strings.Repeat("á", 161)) || buscaValida("a\x00b") {
		t.Fatal("a busca deve aceitar até 160 caracteres válidos, sem byte nulo")
	}
}

func TestCalcularComissao(t *testing.T) {
	for _, c := range []struct{ base, pontos, valor int64 }{
		{2001, 1000, 200}, {12345, 500, 617}, {1, 5000, 1}, {1000000000000000, 10000, 1000000000000000}, {9999, 0, 0},
	} {
		if got := calcularComissao(c.base, c.pontos); got != c.valor {
			t.Errorf("calcularComissao(%d,%d) = %d, esperado %d", c.base, c.pontos, got, c.valor)
		}
	}
}

func TestChaveExigeValorUnico(t *testing.T) {
	for _, c := range []struct {
		valores []string
		valida  bool
	}{
		{nil, false}, {[]string{"curta"}, false}, {[]string{"chave-valida"}, true}, {[]string{"chave-valida", "outra-chave"}, false}, {[]string{" chave-valida"}, false},
	} {
		r := httptest.NewRequest("POST", "/vendas", nil)
		for _, v := range c.valores {
			r.Header.Add("Idempotency-Key", v)
		}
		_, err := chave(r)
		if (err == nil) != c.valida {
			t.Errorf("chave %v: erro %v", c.valores, err)
		}
	}
}
