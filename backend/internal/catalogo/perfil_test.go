package catalogo

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"treinopp/backend/internal/cadastro"
)

func TestPerfilProfissional(t *testing.T) {
	d := perfilTreinador{Nome: " Ana ", Email: "ANA@example.org", DataNascimento: "1990-01-01",
		CPF: "123.456.789-01", Especialidades: []string{" Pilates "}, Status: "ferias"}
	if !d.validar() || d.CPF != "12345678901" || d.Especialidades[0] != "Pilates" {
		t.Fatal("perfil válido rejeitado")
	}
	for _, invalido := range []perfilTreinador{
		{Nome: "Ana", Email: "ana@example.org", Status: "inexistente"},
		{Nome: "Ana", Email: "ana@example.org", DataNascimento: "2023-02-29"},
		{Nome: "Ana", Email: "ana@example.org", CPF: "123"},
		{Nome: "Ana", Email: "ana@example.org", Especialidades: []string{""}},
	} {
		if invalido.validar() {
			t.Fatal("perfil inválido aceito")
		}
	}
}

func TestVisibilidadePerfil(t *testing.T) {
	id := int64(4)
	for _, caso := range []struct {
		nome                string
		visibilidade        visibilidadeTreinador
		contato, documentos bool
	}{
		{"aluno", visibilidadeTreinador{usuario: 3}, false, false},
		{"treinador", visibilidadeTreinador{usuario: 3, equipe: true}, true, false},
		{"admin", visibilidadeTreinador{usuario: 3, equipe: true, admin: true}, true, true},
		{"titular", visibilidadeTreinador{usuario: 4}, true, true},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			p := treinadorItem{perfilTreinador: perfilTreinador{Nome: "Ana", Email: "ana@example.org",
				Telefone: "123", CPF: "12345678901", DataNascimento: "1990-01-01",
				Endereco: &cadastro.Endereco{Cidade: "São Paulo"}}, UsuarioID: &id}
			caso.visibilidade.filtrar(&p)
			b, err := json.Marshal(p)
			if err != nil {
				t.Fatal(err)
			}
			for _, campo := range []struct {
				chave    string
				presente bool
			}{
				{"email", caso.contato}, {"telefone", caso.contato}, {"cpf", caso.documentos},
				{"dataNascimento", caso.documentos}, {"endereco", caso.documentos},
			} {
				if strings.Contains(string(b), `"`+campo.chave+`"`) != campo.presente {
					t.Fatalf("visibilidade incorreta de %s", campo.chave)
				}
			}
		})
	}
}

func TestRotasNovasSemIdentidade(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	for _, recurso := range []string{"treinadores", "exercicios"} {
		for _, metodo := range []string{"GET", "PUT", "DELETE"} {
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, httptest.NewRequest(metodo, "/v1/academias/1/"+recurso+"/2", nil))
			if w.Code != 401 {
				t.Fatalf("%s %s: %d", metodo, recurso, w.Code)
			}
		}
	}
}
