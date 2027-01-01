package ia

import (
	"strings"
	"testing"
)

func TestMateriaisRevisados(t *testing.T) {
	m := conteudoMaterial{Tipo: "documento", Titulo: "Meu método", Texto: "Texto revisado"}
	if !m.valido() {
		t.Fatal("não aceitou o documento")
	}
	m.Tipo = "video"
	if m.valido() {
		t.Fatal("vídeo sem arquivo")
	}
	id := int64(12)
	m.VideoID = &id
	if !m.valido() {
		t.Fatal("vídeo com descrição")
	}
	m.Tipo = "exemplo"
	if m.valido() {
		t.Fatal("arquivo em exemplo de texto")
	}
	m.VideoID = nil
	for _, s := range []string{"", "nome@example.org", "(11) 99999-1234", strings.Repeat("x", 32001)} {
		m.Texto = s
		if m.valido() {
			t.Fatal("aceitou dado inválido")
		}
	}
	m.Tipo = "duvida"
	m.Texto = strings.Repeat("a", 601)
	if m.valido() {
		t.Fatal("resposta longa demais")
	}
}
func TestFontesInternasNuncaVaoParaAtendimento(t *testing.T) {
	p := PerfilAtendimento{perfil: agente{Fontes: []string{"biblioteca", "modelos", "frequencia", "treinos", "aulas"}}}
	if !p.Usa("biblioteca") || !p.Usa("aulas") {
		t.Fatal("não incluiu as fontes selecionadas")
	}
	for _, f := range []string{"modelos", "frequencia", "treinos", "planos", "alunos"} {
		if p.Usa(f) {
			t.Fatal("fonte inesperada", f)
		}
	}
}
