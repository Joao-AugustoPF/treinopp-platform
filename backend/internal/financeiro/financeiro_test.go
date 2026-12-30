package financeiro

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestVencimento(t *testing.T) {
	for _, tc := range []struct {
		inicio            string
		duracao           int
		competencia, want string
	}{
		{"2024-01-31", 3, "2024-01", "2024-01-31"},
		{"2024-01-31", 3, "2024-02", "2024-02-29"},
		{"2025-01-31", 3, "2025-02", "2025-02-28"},
		{"2025-12-30", 2, "2026-01", "2026-01-30"},
		{"2025-12-30", 2, "2025-11", ""},
		{"2025-12-30", 2, "2026-02", ""},
		{"2025-12-30", 2, "2026-1", ""},
		{"2025-12-30", 0, "2025-12", ""},
	} {
		inicio, ok := dataCivil(tc.inicio)
		if !ok {
			t.Fatal(tc.inicio)
		}
		got, ok := vencimento(inicio, tc.duracao, tc.competencia)
		if tc.want == "" {
			if ok {
				t.Errorf("%s: vencimento inesperado %v", tc.competencia, got)
			}
		} else if !ok || got.Format("2006-01-02") != tc.want || got.Location() != time.UTC {
			t.Errorf("%s: %v, %v", tc.competencia, got, ok)
		}
	}
}

func TestEntradasFinanceirasInvalidas(t *testing.T) {
	r := httptest.NewRequest("POST", "/", nil)
	for _, competencia := range []string{"", "2025-1", "2025-00", "2025-13", "0000-01", "2025-01-01"} {
		if competenciaValida(competencia) {
			t.Errorf("competência inválida aceita: %q", competencia)
		}
		if _, _, err := gerarMensalidade(r, nil, 1, 1, competencia); err != errInvalido {
			t.Errorf("geração %q: %v", competencia, err)
		}
		if _, _, err := gerarLote(r, nil, 1, competencia); err != errInvalido {
			t.Errorf("lote %q: %v", competencia, err)
		}
	}
	if !competenciaValida("2024-02") {
		t.Fatal("competência válida rejeitada")
	}
	for _, query := range []string{"?ativo=sim", "?ativo=", "?ativo=true&ativo=false", "?q=%00", "?q=a&q=b"} {
		rec := httptest.NewRecorder()
		_, _, err := listarPlanos(rec, httptest.NewRequest("GET", "/"+query, nil), nil, 1)
		if err != errInvalido {
			t.Errorf("filtro %q: %v", query, err)
		}
	}
	for _, dados := range []dadosPlano{
		{Nome: "Plano", Valor: 1, Duracao: 1},
		{Nome: "Plano", Valor: 1, Duracao: 1, Condicoes: "\x00"},
		{Nome: "Plano", Valor: 1, Duracao: 1, Condicoes: strings.Repeat("a", 2001)},
	} {
		if _, _, err := salvarPlano(r, nil, 1, 2, dados); err != errInvalido {
			t.Errorf("alteração inválida aceita: %+v", dados)
		}
	}
	if _, _, err := pagar(r, nil, 1, 1, 1, "pix", strings.Repeat("a", 501)); err != errInvalido {
		t.Fatal(err)
	}
}

func TestPlanoRespostaIncluiCamposDoContrato(t *testing.T) {
	ativo := false
	p := plano{ID: 1, dadosPlano: dadosPlano{Nome: "Plano", Valor: 123, Duracao: 2, Condicoes: "Condições", Ativo: &ativo}}
	dados, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	var campos map[string]any
	if err := json.Unmarshal(dados, &campos); err != nil {
		t.Fatal(err)
	}
	if campos["ativo"] != false || campos["condicoes"] != "Condições" || campos["valorCentavos"] != float64(123) {
		t.Fatalf("resposta inválida: %s", dados)
	}
}

func TestValidacoesFinanceiras(t *testing.T) {
	for _, s := range []string{"", "2025-02-29", "2025-2-01", "0000-01-01"} {
		if _, ok := dataCivil(s); ok {
			t.Errorf("data aceita: %q", s)
		}
	}
	r := httptest.NewRequest("POST", "/", nil)
	for _, tc := range []struct {
		nome    string
		valor   int64
		duracao int
	}{
		{"", 1, 1}, {"Plano", 0, 1}, {"Plano", -1, 1}, {"Plano", 1, 0}, {"Plano", 1, 1201}, {"\x00", 1, 1},
	} {
		_, _, err := salvarPlano(r, nil, 1, 0, dadosPlano{Nome: tc.nome, Valor: tc.valor, Duracao: tc.duracao})
		if err != errInvalido {
			t.Errorf("plano inválido aceito: %+v", tc)
		}
	}
	if !formaValida("pix") || !formaValida("dinheiro") || formaValida("PIX") || formaValida("") {
		t.Fatal("formas de pagamento inválidas")
	}
	if _, _, err := pagar(r, nil, 1, 1, 1, "cartao", ""); err != errInvalido {
		t.Fatal(err)
	}
	if _, _, err := estornar(r, nil, 1, 1, 1, " "); err != errInvalido {
		t.Fatal(err)
	}
	if _, _, err := criarAssinatura(r, nil, 1, 1, 1, "2025-02-30"); err != errInvalido {
		t.Fatal(err)
	}
}

func TestRotasSemIdentidade(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, path := range []string{"/v1/academias/1/planos", "/v1/academias/1/alunos/1/mensalidades"} {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest("GET", path, strings.NewReader("")))
		if rec.Code != 401 {
			t.Errorf("%s: %d", path, rec.Code)
		}
	}
}
