package ia

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPolitica(t *testing.T) {
	s := &Servico{percentual: 0, piloto: map[int64]bool{42: true}, limite: 5, provedores: map[string]provedor{"openai": {chave: "teste", modelo: "teste"}}}
	if s.liberada(1) || !s.liberada(42) {
		t.Fatal("liberação inicial ou piloto incorreto")
	}
	s.percentual = 100
	if !s.liberada(1) {
		t.Fatal("liberação integral incorreta")
	}
	s.percentual = 37
	for id, esperado := range map[int64]bool{1: true, 2: true, 3: false, 4: false, 7: true} {
		if s.liberada(id) != esperado {
			t.Fatal("seleção de espaços incorreta")
		}
	}
	c := configuracao{Provedor: "openai"}
	v := s.view(42, c, 2)
	if !v.Elegiveis || v.Liberadas || v.Limite != 5 || v.Consumo != 2 || v.Cota != 3 || len(v.Disponiveis) != 1 {
		t.Fatal("configuração desabilitada incorreta")
	}
	if s.view(3, c, 0).Elegiveis {
		t.Fatal("espaço fora do piloto recebeu indicação de liberação")
	}
	c.Respostas = true
	if !s.view(42, c, 9).Liberadas || s.view(42, c, 9).Cota != 0 {
		t.Fatal("cota ou liberação incorreta")
	}
	c.Provedor = "anthropic"
	if s.view(42, c, 0).Liberadas {
		t.Fatal("provedor ausente liberado")
	}
}

func TestEntrada(t *testing.T) {
	for _, tc := range []struct {
		f, i, e string
		ok      bool
	}{
		{"resposta", "instrução", "entrada", true}, {"treino", "instrução", "entrada", true},
		{"outro", "instrução", "entrada", false}, {"resposta", " ", "entrada", false},
		{"resposta", "instrução", strings.Repeat("a", 16385), false}, {"treino", strings.Repeat("a", 8193), "entrada", false},
		{"treino", "instrução", "\xff", false},
	} {
		if entradaValida(tc.f, tc.i, tc.e) != tc.ok {
			t.Fatal("validação incorreta")
		}
	}
}

func TestConfiguracaoAmbiente(t *testing.T) {
	for _, nome := range []string{"IA_QA_PORT", "IA_RESPOSTAS_PERCENTUAL", "IA_RESPOSTAS_PILOTO", "IA_LIMITE_DIARIO", "OPENAI_API_KEY", "OPENAI_MODEL", "ANTHROPIC_API_KEY", "ANTHROPIC_MODEL"} {
		t.Setenv(nome, "")
	}
	if s, err := Novo(); err != nil || s.percentual != 0 || s.provedores["openai"].disponivel() {
		t.Fatal("padrão inválido")
	}
	for _, tc := range []struct{ nome, valor string }{{"IA_RESPOSTAS_PERCENTUAL", "101"}, {"IA_RESPOSTAS_PERCENTUAL", "-1"}, {"IA_LIMITE_DIARIO", "0"}, {"IA_RESPOSTAS_PILOTO", "1,abc"}} {
		t.Setenv(tc.nome, tc.valor)
		if _, err := Novo(); err == nil {
			t.Fatal("configuração inválida aceita")
		}
		t.Setenv(tc.nome, "")
	}
}

func TestErroHTTPSanitizado(t *testing.T) {
	for _, tc := range []struct {
		err    error
		status int
	}{{ErrEntrada, 400}, {ErrAcesso, 403}, {ErrDesabilitada, 403}, {ErrCota, 429}, {ErrIndisponivel, 503}, {ErrProvedor, 502}, {ErrInterno, 500}} {
		w := httptest.NewRecorder()
		ErroHTTP(w, tc.err)
		if w.Code != tc.status || !strings.Contains(w.Body.String(), `"code"`) || strings.Contains(w.Body.String(), tc.err.Error()) && tc.err == ErrProvedor {
			t.Fatal("erro HTTP inválido")
		}
	}
}
