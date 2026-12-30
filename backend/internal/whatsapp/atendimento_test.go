package whatsapp

import (
	"encoding/json"
	"net/http/httptest"
	"testing"
)

func TestValidarAcaoAtendimentoWhatsApp(t *testing.T) {
	for _, teste := range []struct {
		corpo  string
		valido bool
	}{
		{`{"acao":"assumir","estadoEsperado":"aberta","responsavelEsperadoId":null}`, true},
		{`{"acao":"transferir","estadoEsperado":"aberta","responsavelEsperadoId":7,"responsavelId":8}`, true},
		{`{"acao":"encerrar","estadoEsperado":"aberta","responsavelEsperadoId":7}`, true},
		{`{"acao":"reabrir","estadoEsperado":"encerrada","responsavelEsperadoId":null}`, true},
		{`{"acao":"assumir","estadoEsperado":"aberta"}`, false},
		{`{"acao":"assumir","estadoEsperado":"aberta","responsavelEsperadoId":0}`, false},
		{`{"acao":"transferir","estadoEsperado":"aberta","responsavelEsperadoId":null}`, false},
		{`{"acao":"assumir","estadoEsperado":"aberta","responsavelEsperadoId":null,"responsavelId":7}`, false},
		{`{"acao":"encerrar","estadoEsperado":"outro","responsavelEsperadoId":null}`, false},
		{`{"acao":"outro","estadoEsperado":"aberta","responsavelEsperadoId":null}`, false},
	} {
		var entrada acaoAtendimentoWhatsApp
		if err := json.Unmarshal([]byte(teste.corpo), &entrada); err != nil {
			t.Fatal(err)
		}
		_, valido := validarAcaoWhatsApp(entrada)
		if valido != teste.valido {
			t.Errorf("validade inesperada para %s", teste.corpo)
		}
	}
}

func TestIDConversaAtendimentoWhatsApp(t *testing.T) {
	for _, teste := range []struct {
		valor  string
		valido bool
	}{
		{"42", true}, {"0", false}, {"-1", false}, {"042", false}, {"abc", false}, {"9223372036854775808", false},
	} {
		r := httptest.NewRequest("GET", "/", nil)
		r.SetPathValue("conversaId", teste.valor)
		_, valido := idConversaWhatsApp(r)
		if valido != teste.valido {
			t.Errorf("validade inesperada para %q", teste.valor)
		}
	}
}
