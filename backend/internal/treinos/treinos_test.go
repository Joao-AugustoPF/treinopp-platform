package treinos

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestModeloValido(t *testing.T) {
	valido := prescricao{ExercicioID: 1, Series: 3, Repeticoes: 12, PesoGramas: 1000}
	casos := []struct {
		nome     string
		entrada  modelo
		esperado bool
	}{
		{"válido", modelo{Nome: " Treino ", Exercicios: []prescricao{valido}}, true},
		{"vazio", modelo{Nome: "Treino"}, false},
		{"nome NUL", modelo{Nome: "Treino\x00", Exercicios: []prescricao{valido}}, false},
		{"duplicado", modelo{Nome: "Treino", Exercicios: []prescricao{valido, valido}}, false},
		{"séries inválidas", modelo{Nome: "Treino", Exercicios: []prescricao{{ExercicioID: 1, Series: 0, Repeticoes: 12}}}, false},
		{"repetições inválidas", modelo{Nome: "Treino", Exercicios: []prescricao{{ExercicioID: 1, Series: 1, Repeticoes: 1001}}}, false},
		{"peso negativo", modelo{Nome: "Treino", Exercicios: []prescricao{{ExercicioID: 1, Series: 1, Repeticoes: 1, PesoGramas: -1}}}, false},
		{"id inválido", modelo{Nome: "Treino", Exercicios: []prescricao{{Series: 1, Repeticoes: 1}}}, false},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			if obtido := caso.entrada.valido(); obtido != caso.esperado {
				t.Fatalf("obtido %v", obtido)
			}
		})
	}
}

func TestAvaliacaoDatas(t *testing.T) {
	casos := []struct {
		inicio, fim, local string
		valido             bool
	}{
		{"2026-12-22T10:00:00-03:00", "2026-12-22T14:00:00Z", "Sala", true},
		{"2026-12-22T10:00:00", "2026-12-22T11:00:00", "Sala", false},
		{"2026-12-22T10:00:00Z", "2026-12-22T10:00:00Z", "Sala", false},
		{"2026-02-30T10:00:00Z", "2026-12-22T11:00:00Z", "Sala", false},
		{"2026-12-22T10:00:00Z", "2026-12-22T11:00:00Z", "Sala\x00", false},
		{"2027-01-02T10:00:00+24:00", "2027-01-02T14:00:00Z", "Sala", false},
		{"2027-01-02T10:00:00+03:60", "2027-01-02T14:00:00Z", "Sala", false},
		{"2027-01-02T10:00:00.0000001Z", "2027-01-02T10:00:00.0000002Z", "Sala", false},
		{"2027-01-02T10:00:00.000001Z", "2027-01-02T10:00:00.000002Z", "Sala", true},
	}
	for _, caso := range casos {
		entrada := avaliacaoEntrada{TreinadorID: 1, AlunoID: 2, Inicio: caso.inicio, Fim: caso.fim, Local: caso.local}
		_, _, valido := entrada.validar()
		if valido != caso.valido {
			t.Fatalf("validação inesperada para %+v", caso)
		}
	}
}

func TestFormatoExercicioTreino(t *testing.T) {
	dado, err := json.Marshal(exercicioSnapshot{prescricao: prescricao{ExercicioID: 1, Series: 3, Repeticoes: 12, PesoGramas: 1000}, Nome: "Remada"})
	if err != nil {
		t.Fatal(err)
	}
	for _, campo := range []string{`"exercicioId":1`, `"series":3`, `"repeticoes":12`, `"pesoGramas":1000`, `"nome":"Remada"`} {
		if !strings.Contains(string(dado), campo) {
			t.Fatalf("campo ausente em %s", dado)
		}
	}
}

func TestMetadadosDaPrescricao(t *testing.T) {
	modeloValido := func() modelo {
		return modelo{Nome: "Força", Tipo: "Força", FrequenciaSemanal: 3, Orientacoes: "Controlar a descida",
			Exercicios: []prescricao{{ExercicioID: 1, Series: 3, Repeticoes: 12, DescansoSegundos: 90}}}
	}
	valido := modeloValido()
	if !valido.valido() {
		t.Fatal("prescrição válida recusada")
	}
	for _, alterar := range []func(*modelo){
		func(m *modelo) { m.FrequenciaSemanal = 8 },
		func(m *modelo) { m.Orientacoes = "\x00" },
		func(m *modelo) { m.Exercicios[0].DescansoSegundos = -1 },
		func(m *modelo) { id := int64(0); m.Exercicios[0].EquipamentoID = &id },
	} {
		invalido := modeloValido()
		alterar(&invalido)
		if invalido.valido() {
			t.Fatalf("prescrição inválida aceita: %+v", invalido)
		}
	}
}
