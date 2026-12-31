package agenda

import (
	"testing"
	"time"
)

func TestSemanasLocaisPreservamHorarioNoFuso(t *testing.T) {
	fuso, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	inicio, err := time.Parse(time.RFC3339, "2026-03-01T09:00:00-05:00")
	if err != nil {
		t.Fatal(err)
	}
	seguinte, ok := semanasLocais(inicio, 1, fuso)
	if !ok || seguinte.In(fuso).Format(time.RFC3339) != "2026-03-08T09:00:00-04:00" {
		t.Fatalf("horário semanal incorreto: %v, %v", seguinte, ok)
	}
	inexistente, err := time.Parse(time.RFC3339, "2026-03-01T02:30:00-05:00")
	if err != nil {
		t.Fatal(err)
	}
	if _, ok = semanasLocais(inexistente, 1, fuso); ok {
		t.Fatal("horário inexistente aceito")
	}
}
