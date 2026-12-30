package catalogo

import (
	"net/http/httptest"
	"testing"
)

func TestFiltrosExercicios(t *testing.T) {
	for _, caso := range []struct {
		query      string
		valido     bool
		quantidade int
	}{
		{"", true, 0},
		{"?equipamento=Barra&musculo=Peitoral&destaques=5,1", true, 2},
		{"?equipamento=barra", false, 0},
		{"?musculo=Core&musculo=Core", false, 0},
		{"?destaques=01", false, 0}, {"?destaques=1,1", false, 0},
		{"?destaques=", false, 0}, {"?destaques=-1", false, 0},
	} {
		w := httptest.NewRecorder()
		_, _, ids, ok := filtrosExercicios(w, httptest.NewRequest("GET", "/"+caso.query, nil))
		if ok != caso.valido || len(ids) != caso.quantidade {
			t.Errorf("consulta %s: %v %v", caso.query, ok, ids)
		}
		if !ok && w.Code != 400 {
			t.Errorf("status %d", w.Code)
		}
	}
}
