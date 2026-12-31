package cadastro

import (
	"context"
	"database/sql"
	"errors"
)

// PrimeiraAcademia só atende o operador em uma instalação vazia. A criação da
// identidade externa ocorre depois da validação e da exclusão de concorrentes.
func PrimeiraAcademia(ctx context.Context, db *sql.DB, nome, issuer string, registrar func() (string, error)) (Academia, error) {
	d := novaAcademia{dadosAcademia: dadosAcademia{Nome: nome}, Tipo: "academia"}
	if issuer == "" || !validarNovaAcademia(&d) {
		return Academia{}, errors.New("dados da primeira academia inválidos")
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return Academia{}, err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "LOCK TABLE usuarios, academias IN SHARE ROW EXCLUSIVE MODE NOWAIT"); err != nil {
		return Academia{}, err
	}
	var ocupado bool
	if err = tx.QueryRowContext(ctx, "SELECT EXISTS (SELECT FROM usuarios) OR EXISTS (SELECT FROM academias)").Scan(&ocupado); err != nil {
		return Academia{}, err
	}
	if ocupado {
		return Academia{}, errors.New("instalação já iniciada")
	}
	subject, err := registrar()
	if err != nil {
		return Academia{}, err
	}
	if subject == "" {
		return Academia{}, errors.New("identidade não confirmada")
	}
	var usuario int64
	if err = tx.QueryRowContext(ctx, "INSERT INTO usuarios (issuer,subject) VALUES ($1,$2) RETURNING id", issuer, subject).Scan(&usuario); err != nil {
		return Academia{}, err
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO liberacoes_espacos (usuario_id,tipo) VALUES ($1,'academia')", usuario); err != nil {
		return Academia{}, err
	}
	a, err := criarComLiberacao(ctx, tx, usuario, d)
	if err != nil {
		return Academia{}, err
	}
	return a, tx.Commit()
}
