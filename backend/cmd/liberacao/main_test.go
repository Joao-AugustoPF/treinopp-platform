package main

import (
	"context"
	"testing"
)

func TestRecusarEntradaInvalidaAntesDeAbrirBanco(t *testing.T) {
	for _, args := range [][]string{
		nil, {"liberar", "1"}, {"apagar", "1", "academia"},
		{"liberar", "-1", "academia"}, {"revogar", "abc", "personal"},
		{"liberar", "1", "admin"}, {"liberar", "1", "academia", "extra"},
	} {
		_, err := executar(context.Background(), args, "")
		if err == nil || err.Error() == "configure DATABASE_URL explicitamente" {
			t.Errorf("aceitou argumentos inválidos %v", args)
		}
	}
	for _, acao := range []string{"liberar", "revogar"} {
		if _, err := executar(context.Background(), []string{acao, "1", "personal"}, ""); err == nil {
			t.Error("aceitou banco implícito")
		}
	}
}
