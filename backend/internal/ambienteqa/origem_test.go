package ambienteqa

import "testing"

func TestOrigemRestrita(t *testing.T) {
	const destino = "https://exemplo.invalid"
	for _, v := range []string{"0", "01", "65536", "1/caminho", "https://outro.invalid"} {
		t.Setenv("TESTE_PORTA", v)
		if _, err := Origem("TESTE_PORTA", destino); err == nil {
			t.Error("aceitou destino inesperado")
		}
	}
	t.Setenv("TESTE_PORTA", "")
	if s, err := Origem("TESTE_PORTA", destino); err != nil || s != destino {
		t.Error("origem incorreta")
	}
}
