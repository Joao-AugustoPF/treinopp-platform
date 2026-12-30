package main

import (
	"bytes"
	"context"
	"strings"
	"testing"
)

func TestErrosDeConfiguracao(t *testing.T) {
	casos := []struct {
		args   []string
		url    string
		motivo string
	}{
		{nil, "", "comando desconhecido"},
		{[]string{"down"}, "postgres://segredo", "comando desconhecido"},
		{[]string{"status"}, "", "configure DATABASE_URL"},
		{[]string{"up"}, "postgres://usuario:segredo@%/banco", "URL PostgreSQL válida"},
		{[]string{"status"}, "postgres://usuario:segredo@127.0.0.1:1/banco?sslmode=disable", "não foi possível conectar"},
	}
	for _, caso := range casos {
		var saida bytes.Buffer
		err := executar(context.Background(), caso.args, func(string) string { return caso.url }, &saida)
		if err == nil || !strings.Contains(err.Error(), caso.motivo) {
			t.Errorf("erro inesperado para %v: %v", caso.args, err)
		}
		if err != nil && (strings.Contains(err.Error(), "segredo") || strings.Contains(err.Error(), "postgres://")) {
			t.Error("erro expôs dados da conexão")
		}
		if saida.Len() != 0 {
			t.Error("falha de configuração não deve imprimir estado")
		}
	}
}
