package cadastro

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestCamposCadastro(t *testing.T) {
	base := dadosAluno{Nome: "Ana", Email: "ana@example.org", Telefone: "123", DataNascimento: "2000-01-01",
		CPF: "123.456.789-01", Endereco: &Endereco{Logradouro: " Rua A ", Estado: "SP"}, Status: "pendente", MaxReservas: 3}
	if !validarAluno(&base, time.Now(), time.UTC) || base.CPF != "12345678901" || base.Endereco.Logradouro != "Rua A" {
		t.Fatal("dados válidos não foram normalizados")
	}
	for _, alterar := range []func(*dadosAluno){
		func(d *dadosAluno) { d.Status = "desconhecido" },
		func(d *dadosAluno) { d.MaxReservas = -1 },
		func(d *dadosAluno) { d.CPF = "123" },
		func(d *dadosAluno) { d.Endereco = &Endereco{Cidade: strings.Repeat("x", 101)} },
		func(d *dadosAluno) { id := int64(0); d.TreinadorID = &id },
	} {
		d := base
		alterar(&d)
		if validarAluno(&d, time.Now(), time.UTC) {
			t.Fatal("dados inválidos aceitos")
		}
	}
}

func TestCoordenadasAcademia(t *testing.T) {
	lat, lon := 90.0, -180.0
	d := dadosAcademia{Nome: "Academia", Latitude: &lat, Longitude: &lon}
	if !validarAcademia(&d) {
		t.Fatal("limites válidos rejeitados")
	}
	lat = 91
	if validarAcademia(&d) {
		t.Fatal("latitude inválida aceita")
	}
	lat = 0
	lon = -181
	if validarAcademia(&d) {
		t.Fatal("longitude inválida aceita")
	}
}

func TestStatusAlunoFiltro(t *testing.T) {
	for _, caso := range []struct {
		query string
		ok    bool
	}{
		{"", true}, {"?status=pendente", true}, {"?status=bloqueado", true}, {"?status=Ativo", false}, {"?status=ativo&status=inativo", false},
	} {
		w := httptest.NewRecorder()
		_, ok := parametroStatus(w, httptest.NewRequest("GET", "/"+caso.query, nil))
		if ok != caso.ok || (!ok && w.Code != 400) {
			t.Fatalf("filtro %s: %v, %d", caso.query, ok, w.Code)
		}
	}
}

func TestAlunoSemDadosPrivados(t *testing.T) {
	a := Aluno{dadosAluno: dadosAluno{Nome: "Ana", CPF: "12345678901", Endereco: &Endereco{Cidade: "São Paulo"}, Status: "ativo"}}
	a.CPF = ""
	a.Endereco = nil
	b, err := json.Marshal(a)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(b), `"cpf"`) || strings.Contains(string(b), `"endereco"`) || !strings.Contains(string(b), `"maxReservas":0`) {
		t.Fatalf("resposta inesperada: %s", b)
	}
}

func TestRotasNovasSemIdentidade(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, rota := range []struct{ metodo, caminho string }{
		{"PUT", "/v1/academias/1"}, {"GET", "/v1/academias/1/alunos/2"},
		{"PUT", "/v1/academias/1/alunos/2"}, {"DELETE", "/v1/academias/1/alunos/2"},
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(rota.metodo, rota.caminho, nil))
		if w.Code != 401 {
			t.Fatalf("%s %s: %d", rota.metodo, rota.caminho, w.Code)
		}
	}
}
