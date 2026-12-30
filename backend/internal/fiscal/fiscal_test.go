package fiscal

import (
	"context"
	"database/sql"
	"testing"

	"treinopp/backend/internal/nacional"
)

func TestPerfilVinculado(t *testing.T) {
	p := nacional.Perfil{Documento: "00000000000191", Ambiente: "homologacao", Serie: "00900"}
	documento := sql.NullString{String: p.Documento, Valid: true}
	ambiente := sql.NullString{String: p.Ambiente, Valid: true}
	serie := sql.NullInt64{Int64: 900, Valid: true}
	if !perfilVinculado(p, documento, ambiente, serie) {
		t.Fatal("a série normalizada deveria corresponder")
	}
	for _, caso := range []struct {
		documento, ambiente sql.NullString
		serie               sql.NullInt64
	}{
		{sql.NullString{String: "outro", Valid: true}, ambiente, serie},
		{documento, sql.NullString{String: "producao", Valid: true}, serie},
		{documento, ambiente, sql.NullInt64{Int64: 901, Valid: true}},
		{documento, ambiente, sql.NullInt64{}},
	} {
		if perfilVinculado(p, caso.documento, caso.ambiente, caso.serie) {
			t.Error("perfil divergente aceito")
		}
	}
}

func TestDadosNecessarios(t *testing.T) {
	casos := []struct {
		nome, cpf string
		valido    bool
	}{
		{"Aluno de ensaio", "12345678901", true},
		{"", "12345678901", false},
		{"  ", "12345678901", false},
		{"Aluno de ensaio", "", false},
		{"Aluno de ensaio", "1234567890", false},
		{"Aluno de ensaio", "1234567890x", false},
	}
	for _, caso := range casos {
		if got := dadosValidos(caso.nome, caso.cpf); got != caso.valido {
			t.Errorf("validade inesperada para nome presente=%t e tamanho do CPF=%d", caso.nome != "", len(caso.cpf))
		}
	}
}

func TestOrientacaoFiscal(t *testing.T) {
	if got := orientacao("estorno", "bloqueada", false); got != "O pagamento foi estornado antes da emissão." {
		t.Errorf("orientação de bloqueio: %q", got)
	}
	if got := orientacao("", "emitida", true); got != "Revise a situação fiscal do pagamento estornado junto ao emissor." {
		t.Errorf("orientação de revisão: %q", got)
	}
	for _, motivo := range []string{"dados", "emissor", "rejeicao", "indisponivel", "limite"} {
		if orientacao(motivo, "incerta", false) == "" {
			t.Errorf("sem orientação para %s", motivo)
		}
	}
}

func TestProcessarRecusaLoteSemLimite(t *testing.T) {
	for _, limite := range []int{-1, 0, 1001} {
		if _, err := Processar(context.Background(), nil, nil, limite); err == nil {
			t.Errorf("limite %d aceito", limite)
		}
	}
}
