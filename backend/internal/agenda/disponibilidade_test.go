package agenda

import (
	"testing"
	"time"
)

func TestValidarHorariosSemanais(t *testing.T) {
	base := horarioSemanal{DiaSemana: 1, InicioMinuto: 600, FimMinuto: 720, DuracaoMinutos: 45, IntervaloMinutos: 15, Local: " Sala "}
	adjacente := base
	adjacente.InicioMinuto, adjacente.FimMinuto = 720, 840
	if !validarHorarios([]horarioSemanal{base, adjacente}) {
		t.Fatal("horários adjacentes devem ser aceitos")
	}
	if validarHorarios([]horarioSemanal{base, base}) {
		t.Fatal("horários sobrepostos devem ser recusados")
	}
	for _, alterado := range []horarioSemanal{
		{DiaSemana: 7, InicioMinuto: 600, FimMinuto: 720, DuracaoMinutos: 30, Local: "Sala"},
		{DiaSemana: 1, InicioMinuto: 600, FimMinuto: 720, DuracaoMinutos: 0, Local: "Sala"},
		{DiaSemana: 1, InicioMinuto: 600, FimMinuto: 720, DuracaoMinutos: 30, Local: "\x00"},
	} {
		if validarHorarios([]horarioSemanal{alterado}) {
			t.Fatalf("horário inválido aceito: %+v", alterado)
		}
	}
}

func TestSlotsNoFusoDaAcademia(t *testing.T) {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		t.Fatal(err)
	}
	dia, err := time.ParseInLocation("2006-01-02", "2030-01-07", loc)
	if err != nil {
		t.Fatal(err)
	}
	horarios := []horarioSemanal{{DiaSemana: int(dia.Weekday()), InicioMinuto: 600, FimMinuto: 720,
		DuracaoMinutos: 45, IntervaloMinutos: 15, Local: "Sala"}}
	slots := gerarSlots(dia, loc, horarios)
	if len(slots) != 2 || slots[0].Inicio.Format(time.RFC3339) != "2030-01-07T13:00:00Z" ||
		slots[1].Inicio.Sub(slots[0].Fim) != 15*time.Minute {
		t.Fatalf("slots inesperados: %+v", slots)
	}
}

func TestSlotsEmMudancaDeHorarioDeVerao(t *testing.T) {
	loc, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	dia, err := time.ParseInLocation("2006-01-02", "2030-03-10", loc)
	if err != nil {
		t.Fatal(err)
	}
	h := []horarioSemanal{{DiaSemana: int(dia.Weekday()), InicioMinuto: 0, FimMinuto: 240,
		DuracaoMinutos: 60, Local: "Sala"}}
	slots := gerarSlots(dia, loc, h)
	if len(slots) != 2 || slots[0].Inicio.Hour() != 5 || slots[1].Inicio.Hour() != 7 {
		t.Fatalf("horários inexistentes não podem ser oferecidos: %+v", slots)
	}
}
