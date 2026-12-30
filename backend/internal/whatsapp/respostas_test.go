package whatsapp

import (
	"strings"
	"testing"
)

func TestRespostasRapidasValidacao(t *testing.T) {
	atalho := "/horario"
	for _, caso := range []struct {
		entrada entradaResposta
		valido  bool
	}{
		{entradaResposta{"Horário", &atalho, "  Olá!\nAtendimento às 8h.  "}, true},
		{entradaResposta{"", nil, "Texto"}, false},
		{entradaResposta{"Título", nil, strings.Repeat("ç", 4097)}, false},
		{entradaResposta{"Título", nil, "texto\x00oculto"}, false},
		{entradaResposta{"Título", nil, " \n "}, false},
	} {
		if got := caso.entrada.validar(); got != caso.valido {
			t.Errorf("validar = %v, esperado %v", got, caso.valido)
		}
	}
	invalido := "/atalho inválido"
	e := entradaResposta{"Título", &invalido, "Texto"}
	if e.validar() {
		t.Fatal("atalho inválido aceito")
	}
}

func TestContextoRespostaProtegeDados(t *testing.T) {
	nomes := map[string]bool{"mariana": true, "silva": true}
	got := limparContextoResposta("Olá Mariana Silva, horário 12/12, contato teste@example.org ou +5511999999999", nomes)
	for _, dado := range []string{"Mariana", "Silva", "12", "example.org", "5511999999999"} {
		if strings.Contains(got, dado) {
			t.Errorf("dado exposto: %s", dado)
		}
	}
	if !strings.Contains(got, "horário") {
		t.Fatal("contexto útil removido")
	}
	for _, texto := range []string{"Meu CPF é 123", "Preciso falar da cobrança", "Estou com dor"} {
		if limparContextoResposta(texto, nomes) != "" {
			t.Error("mensagem sensível mantida")
		}
	}
	if !rascunhoValido("Olá! Podemos ajudar com os horários disponíveis.") {
		t.Fatal("rascunho simples recusado")
	}
	if !rascunhoValido("O treinador pode ajudar com os horários.") {
		t.Fatal("palavra comum recusada")
	}
	for _, texto := range []string{"Acesse https://example.org", "<b>Olá</b>", "Tome remédio", "Tome ibuprofeno diariamente", "Use uma dose de 5 mg", "Seu diagnóstico é", "Telefone 11999999999", "Olá!\nHorários disponíveis."} {
		if rascunhoValido(texto) {
			t.Errorf("rascunho inseguro aceito: %s", texto)
		}
	}
}
