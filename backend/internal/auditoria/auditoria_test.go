package auditoria

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRecurso(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("PUT /v1/academias/{id}/alunos/{alunoId}/ficha", func(_ http.ResponseWriter, r *http.Request) {
		path, id := recurso(r)
		if path != "alunos/{alunoId}/ficha" || id == nil || *id != 12 {
			t.Fatal(path, id)
		}
	})
	mux.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("PUT", "/v1/academias/9/alunos/12/ficha?q=privado", nil))
}
func TestUmaAcaoPorSucesso(t *testing.T) {
	for _, code := range []int{200, 201, 204, 400, 403, 500} {
		n := 0
		w := resposta{ResponseWriter: httptest.NewRecorder(), registrar: func([]byte) { n++ }}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(code)
		_, _ = w.Write([]byte("a"))
		_, _ = w.Write([]byte("b"))
		if code < 300 && n != 1 || code >= 300 && n != 0 {
			t.Fatalf("status %d: %d", code, n)
		}
	}
}

func TestIdentificadorCriado(t *testing.T) {
	body := []byte(`{"id":56}`)
	if id := criado("produtos", body); id == nil || *id != 56 {
		t.Fatal("produto sem identificador")
	}
	if criado("canal", body) != nil || criado("alunos", []byte(`{"id":"texto"}`)) != nil {
		t.Fatal("identificador indevido")
	}
}
