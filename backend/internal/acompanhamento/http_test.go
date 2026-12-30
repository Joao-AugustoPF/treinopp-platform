package acompanhamento

import (
	"strings"
	"testing"
)

func TestValida(t *testing.T) {
	for _, tc := range []struct {
		nome string
		e    entrada
		ok   bool
	}{
		{"contato", entrada{Texto: "Contato realizado", Chave: "chave"}, true},
		{"vazio", entrada{Texto: "  ", Chave: "chave"}, false},
		{"limite", entrada{Texto: strings.Repeat("á", 2000), Chave: "chave"}, true},
		{"excesso", entrada{Texto: strings.Repeat("á", 2001), Chave: "chave"}, false},
		{"chave ausente", entrada{Texto: "Contato"}, false},
		{"chave espaços", entrada{Texto: "Contato", Chave: " chave"}, false},
	} {
		t.Run(tc.nome, func(t *testing.T) {
			if valida(tc.e) != tc.ok {
				t.Fatal("validação inesperada")
			}
		})
	}
}
func TestRetorno(t *testing.T) {
	for _, tc := range []struct {
		data string
		ok   bool
	}{{"2028-02-29", true}, {"2027-02-29", false}, {"2026-13-01", false}, {"2026-01-01T00:00:00Z", false}} {
		if valida(entrada{Texto: "Contato", Chave: "chave", Retorno: &tc.data}) != tc.ok {
			t.Errorf("data %s", tc.data)
		}
	}
}
