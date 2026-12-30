package catalogo

import (
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestTreinadorValidacao(t *testing.T) {
	negativo := int64(-1)
	casos := []struct {
		nome    string
		entrada treinadorEntrada
		valido  bool
	}{
		{"válido", treinadorEntrada{perfilTreinador: perfilTreinador{Nome: "  Ana   Silva ", Email: " ANA@example.com "}}, true},
		{"sem nome", treinadorEntrada{perfilTreinador: perfilTreinador{Email: "ana@example.com"}}, false},
		{"nome com NUL", treinadorEntrada{perfilTreinador: perfilTreinador{Nome: "Ana\x00Silva", Email: "ana@example.com"}}, false},
		{"email inválido", treinadorEntrada{perfilTreinador: perfilTreinador{Nome: "Ana", Email: "ana"}}, false},
		{"usuário inválido", treinadorEntrada{perfilTreinador: perfilTreinador{Nome: "Ana", Email: "ana@example.com"}, UsuarioID: &negativo}, false},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			entrada := caso.entrada
			if obtido := entrada.validar(); obtido != caso.valido {
				t.Fatalf("validar() = %v", obtido)
			}
			if caso.valido && (entrada.Nome != "Ana Silva" || entrada.Email != "ana@example.com") {
				t.Fatal("normalização incorreta")
			}
		})
	}
}

func TestExercicioValidacao(t *testing.T) {
	for _, caso := range []struct {
		entrada exercicioEntrada
		valido  bool
	}{
		{exercicioEntrada{Nome: "Agachamento", Descricao: " execução "}, true},
		{exercicioEntrada{Nome: "   "}, false},
		{exercicioEntrada{Nome: "Remada\x00"}, false},
		{exercicioEntrada{Nome: "Remada", Descricao: "Texto\x00"}, false},
		{exercicioEntrada{Nome: strings.Repeat("á", 161)}, false},
		{exercicioEntrada{Nome: "Remada", Descricao: strings.Repeat("a", 2001)}, false},
	} {
		if obtido := caso.entrada.validar(); obtido != caso.valido {
			t.Fatalf("validar() = %v para %+v", obtido, caso.entrada)
		}
	}
}

type erroSQL string

func (e erroSQL) Error() string    { return "erro SQL privado" }
func (e erroSQL) SQLState() string { return string(e) }

func TestErrosBanco(t *testing.T) {
	for _, caso := range []struct {
		err    error
		status int
	}{
		{errVinculo, 404}, {erroSQL("23505"), 409}, {errors.New("detalhe privado"), 500},
	} {
		resposta := httptest.NewRecorder()
		erroBanco(resposta, caso.err)
		if resposta.Code != caso.status || strings.Contains(resposta.Body.String(), "privado") {
			t.Fatalf("resposta inesperada: %d %s", resposta.Code, resposta.Body.String())
		}
	}
}

func TestFiltroComNUL(t *testing.T) {
	resposta := httptest.NewRecorder()
	requisicao := httptest.NewRequest("GET", "/?q=%00", nil)
	if _, ok := obterPagina(resposta, requisicao); ok || resposta.Code != 400 {
		t.Fatalf("filtro inválido aceito: status %d", resposta.Code)
	}
}
