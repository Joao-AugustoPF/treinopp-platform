package central

import "testing"

func TestMes(t *testing.T) {
	if !mesValido([]string{"2026-12"}) {
		t.Fatal("mês válido recusado")
	}
	for _, v := range [][]string{nil, {"2026-12", "2026-11"}, {"2026-1"}, {"2026-13"}, {"0000-01"}} {
		if mesValido(v) {
			t.Fatal("mês inválido aceito", v)
		}
	}
}
func TestRede(t *testing.T) {
	if !(entradaRede{"Sul", []int64{1, 2}}).valida(2) {
		t.Fatal("rede válida recusada")
	}
	for _, ids := range [][]int64{nil, {2}, {2, 2}, {2, -1}, {1, 3}} {
		if (entradaRede{"Sul", ids}).valida(2) {
			t.Fatal("rede inválida aceita", ids)
		}
	}
}
