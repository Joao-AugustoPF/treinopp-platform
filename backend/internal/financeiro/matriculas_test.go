package financeiro

import (
	"slices"
	"testing"
)

func TestPausasCivis(t *testing.T) {
	s := situacaoMatricula{contratoMatricula: contratoMatricula{
		Inicio: "2024-01-31", Fim: "2024-05-30", Vencimentos: calendario("2024-01-31", 4)},
		Hoje: "2024-02-10", Emitidas: []string{"2024-01-01"}}
	c, _, err := aplicarPausa(s, pedidoMatricula{Acao: "congelar", Retorno: "2024-03-10"})
	if err != nil || c.Fim != "2024-06-28" || !slices.Equal(c.Vencimentos, []string{"2024-03-29", "2024-04-29", "2024-05-29"}) {
		t.Fatalf("calendário congelado: %+v %v", c, err)
	}
	// A retomada usa o calendário original, sem perder o dia 31.
	s.Fim = c.Fim
	s.TipoPausa = "congelar"
	s.DiaPausa = s.Hoje
	s.Hoje = "2024-02-19"
	s.Retorno = "2024-03-10"
	c, _, err = aplicarPausa(s, pedidoMatricula{Acao: "reativar"})
	if err != nil || c.Fim != "2024-06-08" || !slices.Equal(c.Vencimentos, []string{"2024-03-09", "2024-04-09", "2024-05-09"}) {
		t.Fatalf("retorno antecipado: %+v %v", c, err)
	}
	s.Fim = "2024-05-30"
	s.TipoPausa = "trancar"
	s.Hoje = "2024-03-31"
	c, _, err = aplicarPausa(s, pedidoMatricula{Acao: "reativar"})
	if err != nil || c.Fim != s.Fim || !slices.Equal(c.Vencimentos, []string{"2024-03-31", "2024-04-30"}) {
		t.Fatalf("trancamento: %+v %v", c, err)
	}
}

func TestPausaNaoDuplicaCompetencia(t *testing.T) {
	s := situacaoMatricula{contratoMatricula: contratoMatricula{Fim: "2025-04-29", Vencimentos: calendario("2025-01-31", 3)}, Hoje: "2025-01-31"}
	c, _, err := aplicarPausa(s, pedidoMatricula{Acao: "congelar", Retorno: "2025-03-01"})
	if err != nil || !slices.Equal(c.Vencimentos, []string{"2025-03-01", "2025-04-01", "2025-05-01"}) {
		t.Fatal(c, err)
	}
	s.Emitidas = []string{"2025-03-01"}
	if _, _, err = aplicarPausa(s, pedidoMatricula{Acao: "congelar", Retorno: "2025-03-01"}); err == nil {
		t.Fatal("sobreposição com competência emitida")
	}
}

func TestDestinoERegrasMatricula(t *testing.T) {
	for _, p := range []pedidoMatricula{
		{Acao: "trocar"}, {Acao: "transferir"}, {Acao: "transferir", Aluno: 1, Unidade: 2, Plano: 3},
		{Acao: "transferir", Unidade: 1}, {Acao: "congelar", Retorno: "2025-02-29"}, {Acao: "trancar", Aluno: 1},
		{Acao: "reativar", Retorno: "2025-03-01"}, {Acao: "desconhecida"},
	} {
		if p.valido() {
			t.Fatalf("destino inválido aceito %+v", p)
		}
	}
	if _, err := validarRegras([]byte(`{"minimoDias":1}`)); err == nil {
		t.Fatal("PUT parcial aceito")
	}
	s := situacaoMatricula{contratoMatricula: contratoMatricula{Inicio: "2025-01-01", Fim: "2025-02-01"}, Hoje: "2025-01-01", Atraso: true, Pausa: 1, TipoPausa: "trancar"}
	if err := s.pode(pedidoMatricula{Acao: "reativar"}, regrasMatricula{EmDia: true}); err != nil {
		t.Fatal(err)
	}
	s.Hoje = "2025-02-02"
	if err := s.pode(pedidoMatricula{Acao: "reativar"}, regrasMatricula{}); err == nil {
		t.Fatal("após o fim")
	}
}
