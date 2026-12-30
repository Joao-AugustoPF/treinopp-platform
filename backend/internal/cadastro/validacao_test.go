package cadastro

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestAcademia(t *testing.T) {
	for _, caso := range []struct {
		nome string
		cada dadosAcademia
		ok   bool
	}{
		{"padrão", dadosAcademia{Nome: "  Academia A  "}, true},
		{"UTC", dadosAcademia{Nome: "Academia B", Fuso: "UTC"}, true},
		{"nome vazio", dadosAcademia{Nome: "  "}, false},
		{"nome longo", dadosAcademia{Nome: strings.Repeat("ç", 121)}, false},
		{"fuso inexistente", dadosAcademia{Nome: "Academia", Fuso: "Fuso/Inexistente"}, false},
		{"fuso local", dadosAcademia{Nome: "Academia", Fuso: "Local"}, false},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			if ok := validarAcademia(&caso.cada); ok != caso.ok {
				t.Fatalf("validarAcademia = %v, esperado %v", ok, caso.ok)
			}
			if caso.nome == "padrão" && (caso.cada.Nome != "Academia A" || caso.cada.Fuso != fusoPadrao) {
				t.Fatalf("normalização inesperada: %+v", caso.cada)
			}
		})
	}
}

func TestAluno(t *testing.T) {
	fuso, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		t.Fatal(err)
	}
	agora := time.Date(2024, 1, 1, 1, 0, 0, 0, time.UTC)
	for _, caso := range []struct {
		nome  string
		dados dadosAluno
		ok    bool
	}{
		{"normaliza", dadosAluno{Nome: "  Pessoa A  ", Email: " TESTE@EXEMPLO.COM ", Telefone: " 123 ", DataNascimento: "2000-02-29"}, true},
		{"data de hoje no fuso", dadosAluno{Nome: "Pessoa", Email: "a@exemplo.com", Telefone: "123", DataNascimento: "2023-12-31"}, true},
		{"amanhã no fuso", dadosAluno{Nome: "Pessoa", Email: "a@exemplo.com", Telefone: "123", DataNascimento: "2024-01-01"}, false},
		{"dia inexistente", dadosAluno{Nome: "Pessoa", Email: "a@exemplo.com", Telefone: "123", DataNascimento: "2001-02-29"}, false},
		{"formato inválido", dadosAluno{Nome: "Pessoa", Email: "a@exemplo.com", Telefone: "123", DataNascimento: "1/1/2000"}, false},
		{"ano zero", dadosAluno{Nome: "Pessoa", Email: "a@exemplo.com", Telefone: "123", DataNascimento: "0000-01-01"}, false},
		{"email inválido", dadosAluno{Nome: "Pessoa", Email: "sem-email", Telefone: "123", DataNascimento: "2000-01-01"}, false},
		{"telefone vazio", dadosAluno{Nome: "Pessoa", Email: "a@exemplo.com", Telefone: " ", DataNascimento: "2000-01-01"}, false},
		{"nome vazio", dadosAluno{Nome: " ", Email: "a@exemplo.com", Telefone: "123", DataNascimento: "2000-01-01"}, false},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			if ok := validarAluno(&caso.dados, agora, fuso); ok != caso.ok {
				t.Fatalf("validarAluno = %v, esperado %v", ok, caso.ok)
			}
			if caso.nome == "normaliza" && (caso.dados.Nome != "Pessoa A" || caso.dados.Email != "teste@exemplo.com" || caso.dados.Telefone != "123") {
				t.Fatal("dados não foram normalizados")
			}
		})
	}
}

func TestTokenConvite(t *testing.T) {
	a, resumoA, err := gerarToken()
	if err != nil {
		t.Fatal(err)
	}
	b, resumoB, err := gerarToken()
	if err != nil {
		t.Fatal(err)
	}
	if a == b || bytes.Equal(resumoA, resumoB) || !tokenValido(a) || !tokenValido(b) {
		t.Fatal("tokens devem ser válidos e distintos")
	}
	if len(resumoA) != 32 || !bytes.Equal(resumoA, resumirToken(a)) || bytes.Equal(resumoA, []byte(a)) {
		t.Fatal("resumo inválido")
	}
	for _, token := range []string{"", "abc", a + "=", a + "\n"} {
		if tokenValido(token) {
			t.Fatal("token malformado aceito")
		}
	}
}

func TestFotoAlunoEntrada(t *testing.T) {
	for _, caso := range []struct {
		corpo     string
		informada bool
		id        int64
		valido    bool
	}{
		{`{}`, false, 0, true}, {`{"fotoId":null}`, true, 0, true},
		{`{"fotoId":42}`, true, 42, true}, {`{"fotoId":0}`, false, 0, false},
		{`{"fotoId":-1}`, false, 0, false}, {`{"fotoId":"1"}`, false, 0, false},
		{`{"fotoId":1.5}`, false, 0, false}, {`{"fotoId":9223372036854775808}`, false, 0, false},
	} {
		var entrada entradaAluno
		if err := json.Unmarshal([]byte(caso.corpo), &entrada); err != nil {
			t.Fatal(err)
		}
		foto, ok := entrada.foto()
		if ok != caso.valido || foto.informada != caso.informada || (foto.id != nil && *foto.id != caso.id) || (foto.id == nil && caso.id != 0) {
			t.Errorf("%s: alteração de foto inválida", caso.corpo)
		}
	}
}
