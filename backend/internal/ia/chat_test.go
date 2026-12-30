package ia

import "testing"

func TestPrivacidadeDoChat(t *testing.T) {
	for _, caso := range []string{"Trazer a turma de 24/12/2026 17:30.", "Plano trimestral · R$ 349,00", "Início às 08:00"} {
		if !textoChat(caso, 1800) {
			t.Errorf("informação da agenda ou do plano recusada: %s", caso)
		}
	}
	for _, caso := range []string{"", "Ligue para (11) 90000-6543", "CPF 111.111.111-11", "teste@example.org", "sk-xxxxxxxxxxxx"} {
		if textoChat(caso, 1800) {
			t.Error("texto inválido ou com identificador aceito")
		}
	}
}
