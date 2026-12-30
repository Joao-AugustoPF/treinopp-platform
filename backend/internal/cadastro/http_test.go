package cadastro

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRotasSemIdentidade(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, rota := range []struct{ metodo, caminho string }{
		{"POST", "/v1/academias"},
		{"GET", "/v1/academias/1"},
		{"POST", "/v1/academias/1/alunos"},
		{"GET", "/v1/academias/1/alunos"},
		{"POST", "/v1/academias/1/alunos/2/convites"},
		{"POST", "/v1/convites/aceitar"},
	} {
		t.Run(rota.metodo+" "+rota.caminho, func(t *testing.T) {
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, httptest.NewRequest(rota.metodo, rota.caminho, nil))
			if w.Code != http.StatusUnauthorized {
				t.Fatalf("status %d, esperado 401", w.Code)
			}
		})
	}
}

func TestParametrosAlunos(t *testing.T) {
	for _, caso := range []struct {
		query, busca string
		page, size   int
		ok           bool
	}{
		{"", "", 0, 10, true},
		{"?q=%25_&page=2&pageSize=3", "%_", 2, 3, true},
		{"?page=-1", "", 0, 0, false},
		{"?pageSize=101", "", 0, 0, false},
		{"?q=%00", "", 0, 0, false},
		{"?q=%FF", "", 0, 0, false},
		{"?q=" + strings.Repeat("a", 161), "", 0, 0, false},
	} {
		t.Run(caso.query, func(t *testing.T) {
			w := httptest.NewRecorder()
			busca, page, size, ok := parametrosAlunos(w, httptest.NewRequest("GET", "/"+caso.query, nil))
			if ok != caso.ok || busca != caso.busca || page != caso.page || size != caso.size {
				t.Fatalf("parâmetros = %q, %d, %d, %v", busca, page, size, ok)
			}
			if !ok && w.Code != http.StatusBadRequest {
				t.Fatalf("status %d, esperado 400", w.Code)
			}
		})
	}
}

func TestErroInternoSemDetalhes(t *testing.T) {
	w := httptest.NewRecorder()
	if !responderErro(w, errors.New("detalhe privado")) || w.Code != http.StatusInternalServerError || strings.Contains(w.Body.String(), "detalhe privado") {
		t.Fatal("erro interno expôs detalhes ou status incorreto")
	}
}

func TestConflitoRetorna409(t *testing.T) {
	w := httptest.NewRecorder()
	if !responderErro(w, errConflito) || w.Code != http.StatusConflict {
		t.Fatalf("status %d, esperado 409", w.Code)
	}
}

func TestOrdenarAlunos(t *testing.T) {
	for _, caso := range []struct{ query, esperado string }{
		{"", "nome ASC, id ASC"},
		{"?orderBy=status&direction=desc", "status DESC, id DESC"},
		{"?orderBy=criadoEm", "criado_em ASC, id ASC"},
		{"?orderBy=maxReservas&direction=asc", "max_reservas ASC, id ASC"},
		{"?orderBy=telefone", "telefone ASC, id ASC"},
		{"?orderBy=nome&orderBy=status", ""},
		{"?direction=desc&direction=desc", ""},
		{"?direction=", ""},
		{"?direction=nenhuma", ""},
		{"?orderBy=nome%20desc", ""},
	} {
		t.Run(caso.query, func(t *testing.T) {
			w := httptest.NewRecorder()
			ordem, ok := ordenarAlunos(w, httptest.NewRequest("GET", "/"+caso.query, nil))
			if caso.esperado == "" {
				if ok || w.Code != http.StatusBadRequest {
					t.Fatal("ordem inválida aceita")
				}
			} else if !ok || ordem.sql() != caso.esperado {
				t.Fatalf("ordem %q, esperada %q", ordem.sql(), caso.esperado)
			}
		})
	}
}
