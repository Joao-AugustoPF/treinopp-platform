package cadastro

import "testing"

func TestNovaAcademiaTipo(t *testing.T) {
	for _, tc := range []struct {
		tipo, email string
		valido      bool
	}{
		{"", "", true},
		{"academia", "", true},
		{"academia", "p@example.org", false},
		{"personal", " P@example.org ", true},
		{"personal", "", false},
		{"personal", "invalido", false},
		{"outro", "p@example.org", false},
	} {
		d := novaAcademia{dadosAcademia: dadosAcademia{Nome: "Titular"}, Tipo: tc.tipo, EmailProfissional: tc.email}
		if got := validarNovaAcademia(&d); got != tc.valido {
			t.Errorf("tipo %q email %q: got %v", tc.tipo, tc.email, got)
		}
	}
}
