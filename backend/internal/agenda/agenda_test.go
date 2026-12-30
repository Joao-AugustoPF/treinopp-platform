package agenda

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestIntervalo(t *testing.T) {
	for _, caso := range []struct {
		nome, inicio, fim string
		valido            bool
	}{
		{"com fuso", "2030-01-01T10:00:00-03:00", "2030-01-01T14:00:00Z", true},
		{"sem fuso", "2030-01-01T10:00:00", "2030-01-01T14:00:00Z", false},
		{"dia inválido", "2030-02-30T10:00:00Z", "2030-03-01T14:00:00Z", false},
		{"offset inválido", "2030-01-01T10:00:00+03:60", "2030-01-01T14:00:00Z", false},
		{"mesmo instante", "2030-01-01T10:00:00-03:00", "2030-01-01T13:00:00Z", false},
		{"ordem invertida", "2030-01-01T15:00:00Z", "2030-01-01T14:00:00Z", false},
		{"precisão insuficiente", "2030-01-01T10:00:00.0000001Z", "2030-01-01T10:00:00.0000002Z", false},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			inicio, fim, ok := intervalo(caso.inicio, caso.fim)
			if ok != caso.valido {
				t.Fatalf("intervalo válido = %v, esperado %v", ok, caso.valido)
			}
			if ok && (inicio.Location() != time.UTC || fim.Location() != time.UTC || !inicio.Before(fim)) {
				t.Fatal("intervalo não foi normalizado para UTC")
			}
		})
	}
}

func TestAulaEntrada(t *testing.T) {
	base := aulaEntrada{Nome: " Aula ", TreinadorID: 1, Inicio: "2030-01-01T10:00:00Z", Fim: "2030-01-01T11:00:00Z", Capacidade: 2, Local: " Sala "}
	valida := base
	if !valida.validar() || valida.Nome != "Aula" || valida.Local != "Sala" {
		t.Fatal("aula válida rejeitada ou não normalizada")
	}
	for _, alterar := range []func(*aulaEntrada){
		func(a *aulaEntrada) { a.Nome = " " },
		func(a *aulaEntrada) { a.Local = "Sala\x00" },
		func(a *aulaEntrada) { a.Nome = strings.Repeat("á", 161) },
		func(a *aulaEntrada) { a.TreinadorID = 0 },
		func(a *aulaEntrada) { a.Capacidade = 0 },
		func(a *aulaEntrada) { a.Fim = a.Inicio },
	} {
		entrada := base
		alterar(&entrada)
		if entrada.validar() {
			t.Fatal("aula inválida aceita")
		}
	}
}

func TestTipoEStatusDaAula(t *testing.T) {
	base := aulaEntrada{Nome: "Yoga", TreinadorID: 1, Inicio: "2030-01-01T10:00:00Z", Fim: "2030-01-01T11:00:00Z", Capacidade: 2, Local: "Sala"}
	padrao := base
	if !padrao.validar() || *padrao.Tipo != "outro" || *padrao.Status != "scheduled" {
		t.Fatal("valores padrão inválidos")
	}
	tipo, status := "yoga", "confirmed"
	valida := base
	valida.Tipo, valida.Status = &tipo, &status
	if !valida.validar() {
		t.Fatal("tipo e status válidos rejeitados")
	}
	for _, invalido := range []string{"", "cancelled", "in_progress", "completed"} {
		status = invalido
		if valida.validar() {
			t.Fatalf("status de entrada %q aceito", invalido)
		}
	}
	tipo, status = "pilates", "scheduled"
	if valida.validar() {
		t.Fatal("tipo inválido aceito")
	}
	for _, status := range []string{"scheduled", "confirmed", "cancelled", "in_progress", "completed"} {
		if !statusValido(status) {
			t.Fatalf("filtro de status %q rejeitado", status)
		}
	}
	if statusValido("desconhecido") {
		t.Fatal("filtro de status inválido aceito")
	}
}

type conflitoSQL struct{}

func (conflitoSQL) Error() string    { return "exclusão" }
func (conflitoSQL) SQLState() string { return "23P01" }

func TestConflitoDeHorario(t *testing.T) {
	w := httptest.NewRecorder()
	if !responderErro(w, conflitoSQL{}) || w.Code != http.StatusConflict {
		t.Fatalf("conflito de horário retornou %d", w.Code)
	}
}

func TestChaveIdempotencia(t *testing.T) {
	for _, caso := range []struct {
		valores []string
		valida  bool
	}{
		{nil, true}, {[]string{"pedido-123"}, true}, {[]string{""}, false},
		{[]string{"a", "b"}, false}, {[]string{"a b"}, false}, {[]string{strings.Repeat("a", 129)}, false},
	} {
		r := httptest.NewRequest("POST", "/", nil)
		for _, valor := range caso.valores {
			r.Header.Add("Idempotency-Key", valor)
		}
		if _, ok := chaveIdempotencia(r); ok != caso.valida {
			t.Fatalf("chave %q válida = %v", caso.valores, ok)
		}
	}
}

func TestRepeticaoReserva(t *testing.T) {
	salva := parametrosReserva{aula: 1, aluno: 2, informado: true}
	id, repetida, err := repetirReserva(42, salva, salva)
	if id != 42 || !repetida || err != nil {
		t.Fatal("repetição idêntica não preservou a reserva")
	}
	for _, pedida := range []parametrosReserva{
		{aula: 3, aluno: 2, informado: true},
		{aula: 1, aluno: 4, informado: true},
		{aula: 1, aluno: 2, informado: false},
	} {
		if _, _, err := repetirReserva(42, salva, pedida); !errors.Is(err, errConflito) {
			t.Fatal("reutilização com parâmetros diferentes não gerou conflito")
		}
	}
	w := httptest.NewRecorder()
	responderErro(w, errConflito)
	if w.Code != http.StatusConflict {
		t.Fatalf("status %d, esperado 409", w.Code)
	}
}

func TestRotasSemIdentidade(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, rota := range []struct{ metodo, caminho string }{
		{"POST", "/v1/academias/1/aulas"}, {"GET", "/v1/academias/1/aulas"},
		{"GET", "/v1/academias/1/aulas/2"}, {"PUT", "/v1/academias/1/aulas/2"}, {"DELETE", "/v1/academias/1/aulas/2"},
		{"POST", "/v1/academias/1/aulas/2/reservas"}, {"GET", "/v1/academias/1/aulas/2/reservas"},
		{"DELETE", "/v1/academias/1/reservas/3"}, {"PUT", "/v1/academias/1/reservas/3/presenca"},
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(rota.metodo, rota.caminho, nil))
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("%s %s retornou %d", rota.metodo, rota.caminho, w.Code)
		}
	}
}
