package triagem

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"reflect"
	"strings"
	"testing"
)

type gravacao struct{}

func (gravacao) ExecContext(context.Context, string, ...any) (sql.Result, error) {
	return driver.RowsAffected(1), nil
}

func TestRoteiro(t *testing.T) {
	for _, caso := range []struct {
		nome     string
		idade    int
		escolhas []string
		revisao  bool
	}{
		{"rotina sem marcas", 24, []string{"sim", "geral", "iniciante", "primeira_vez", "2", "30", "nao", "nao", "nao"}, false},
		{"com responsável", 16, []string{"sim", "geral", "iniciante", "primeira_vez", "2", "30", "nao", "nao", "nao"}, true},
		{"retorno", 66, []string{"sim", "forca", "intermediario", "retorno", "longa", "equilibrio", "superiores", "4", "45", "sim", "respiratoria", "conversar", "sim", "movimento"}, true},
	} {
		t.Run(caso.nome, func(t *testing.T) {
			f := Ficha{Idade: caso.idade, Estado: "aberta", Respostas: map[string]string{}}
			for _, op := range caso.escolhas {
				p := f.Proxima()
				if p == nil {
					t.Fatal("ficha encerrada antes do fim")
				}
				if err := f.Responder(t.Context(), gravacao{}, p.ID, op, Selecao{}); err != nil {
					t.Fatal(p.ID, err)
				}
			}
			if f.Estado != "concluida" || f.Revisao() != caso.revisao {
				t.Fatal("revisão ou estado incorreto")
			}
			for k, v := range f.Preferencias() {
				if strings.Contains(v, "respiratoria") || k == "saude" || k == "restricao" {
					t.Fatal("preferência sensível")
				}
			}
		})
	}
}
func TestCorrecaoDoMapa(t *testing.T) {
	f := Ficha{Idade: 25, Estado: "aberta", Respostas: map[string]string{"consentimento": "sim", "objetivo": "geral", "nivel": "iniciante", "experiencia": "primeira_vez", "frequencia": "2", "duracao": "30", "saude": "nao", "dor": "sim"}}
	inicial := f.Versao
	if err := f.Responder(t.Context(), gravacao{}, "regiao1", "chest", Selecao{Figura: "masculino", Lado: "inventado"}); err != ErrEntrada || inicial != f.Versao {
		t.Fatal("lado inválido aceito")
	}
	for _, valor := range []string{"hamstring", "esquerdo", "dor", "leve", "após o treino", "corrigir", "calves", "direito", "cansaco", "variável", "em repouso", "sim", "nao", "nao"} {
		p := f.Proxima()
		if p == nil {
			t.Fatal("faltam perguntas")
		}
		if err := f.Responder(t.Context(), gravacao{}, p.ID, valor, Selecao{}); err != nil {
			t.Fatal(p.ID, err)
		}
	}
	if !reflect.DeepEqual(f.Pontos(), []Ponto{{"calves", "Panturrilha", "direito", "Cansaço", "variável", "em repouso"}}) {
		t.Fatal("correção não aplicada")
	}
	if !reflect.DeepEqual(f.Preferencias(), map[string]string{"faixaEtaria": "adulto", "minutosPorTreino": "30", "experiencia": "primeira_vez"}) {
		t.Fatal("o mapa não pode sair nas preferências")
	}
}
