package whatsapp

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestAutomacaoRegras(t *testing.T) {
	p := padraoAutomacao()
	if !p.valida() || p.Inatividade.Ativa || p.Vencimento.Ativa || p.Atraso.Ativa {
		t.Fatal("as regras devem começar válidas e pausadas")
	}
	casos := []struct {
		nome    string
		alterar func(*configuracaoAutomacao)
		valida  bool
	}{
		{"horário local válido", func(c *configuracaoAutomacao) { c.Inatividade.Horario = "23:59" }, true},
		{"horário inválido", func(c *configuracaoAutomacao) { c.Atraso.Horario = "24:00" }, false},
		{"intervalo de inatividade", func(c *configuracaoAutomacao) { c.Inatividade.Dias = 0 }, false},
		{"antecipação no vencimento", func(c *configuracaoAutomacao) { c.Vencimento.Dias = 0 }, true},
		{"atraso exige dia", func(c *configuracaoAutomacao) { c.Atraso.Dias = 0 }, false},
		{"marcador inesperado", func(c *configuracaoAutomacao) { c.Inatividade.Texto = "Olá {vencimento}" }, false},
		{"marcador incompleto", func(c *configuracaoAutomacao) { c.Atraso.Texto = "Olá {nome" }, false},
		{"template incompleto", func(c *configuracaoAutomacao) { c.Atraso.TemplateNome = "atraso" }, false},
		{"template válido", func(c *configuracaoAutomacao) { c.Atraso.TemplateNome = "atraso"; c.Atraso.TemplateIdioma = "pt_BR" }, true},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			c := p
			caso.alterar(&c)
			if c.valida() != caso.valida {
				t.Fatalf("validade inesperada: %v", c.valida())
			}
		})
	}
	p.Inatividade.Ativa = true
	if p.modelosAtivosValidos() {
		t.Fatal("Cloud ativa exige template")
	}
	p.Inatividade.TemplateNome, p.Inatividade.TemplateIdioma = "inatividade", "pt_BR"
	if !p.modelosAtivosValidos() {
		t.Fatal("template válido recusado")
	}
}

func TestAutomacaoMensagemEParametros(t *testing.T) {
	p := padraoAutomacao()
	texto, parametros := p.Inatividade.mensagem("inatividade", "Ana", "")
	if texto != "Olá, Ana. Sentimos sua falta há 7 dias." || !reflect.DeepEqual(parametros, []string{"Ana", "7"}) {
		t.Fatalf("mensagem de inatividade inesperada: %q %v", texto, parametros)
	}
	texto, parametros = p.Vencimento.mensagem("vencimento", "Ana", "2028-02-29")
	if texto != "Olá, Ana. Sua mensalidade vence em 2028-02-29." || !reflect.DeepEqual(parametros, []string{"Ana", "2028-02-29"}) {
		t.Fatalf("mensagem de vencimento inesperada: %q %v", texto, parametros)
	}
}

func TestAutomacaoConsentimentoEntrada(t *testing.T) {
	var e entradaConsentimentoAutomacao
	if err := json.Unmarshal([]byte(`{"autorizado":false,"comprovante":"Pedido presencial","canal":"presencial","telefone":"+5511900000656"}`), &e); err != nil {
		t.Fatal(err)
	}
	if !e.valida() {
		t.Fatal("revogação explícita válida recusada")
	}
	e.Autorizado = nil
	if e.valida() {
		t.Fatal("autorização ausente aceita")
	}
	e.Autorizado = new(bool)
	e.Telefone = "5511900000656"
	if e.valida() {
		t.Fatal("telefone sem DDI aceito")
	}
	e.Telefone = "+5511900000656"
	e.Comprovante = "  "
	if e.valida() {
		t.Fatal("comprovante vazio aceito")
	}
}
