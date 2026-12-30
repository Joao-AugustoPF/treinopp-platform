//go:build !treinopp_qa

package ambienteqa

import "testing"

func TestPortaExigeBinarioDeTeste(t *testing.T) {
	t.Setenv("TESTE_PORTA", "1234")
	if _, err := Origem("TESTE_PORTA", "https://exemplo.invalid"); err == nil {
		t.Fatal("redirecionou serviço em compilação comum")
	}
}
