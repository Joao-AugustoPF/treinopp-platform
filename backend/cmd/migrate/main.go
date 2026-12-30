package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"os/signal"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
	"treinopp/backend/internal/migracoes"
)

func main() {
	ctx, cancelar := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancelar()
	if err := executar(ctx, os.Args[1:], os.Getenv, os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func executar(ctx context.Context, args []string, getenv func(string) string, saida io.Writer) error {
	if len(args) != 1 || args[0] != "status" && args[0] != "up" {
		return errors.New("comando desconhecido; use migrate status ou migrate up")
	}
	conexao := strings.TrimSpace(getenv("DATABASE_URL"))
	if conexao == "" {
		return errors.New("configure DATABASE_URL explicitamente")
	}
	u, err := url.Parse(conexao)
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") || u.Hostname() == "" || len(u.Path) < 2 {
		return errors.New("DATABASE_URL deve ser uma URL PostgreSQL válida")
	}
	db, err := sql.Open("pgx", conexao)
	if err != nil {
		return errors.New("configuração PostgreSQL inválida")
	}
	defer db.Close()
	db.SetMaxOpenConns(1)
	ping, cancelar := context.WithTimeout(ctx, 5*time.Second)
	err = db.PingContext(ping)
	cancelar()
	if err != nil {
		return errors.New("não foi possível conectar ao PostgreSQL")
	}
	estados, err := migracoes.Executar(ctx, db, "db/migrations", args[0])
	for _, estado := range estados {
		if _, escrever := fmt.Fprintf(saida, "%03d\t%s\t%s\n", estado.Versao, estado.Estado, estado.Nome); escrever != nil {
			return errors.New("não foi possível escrever o estado das migrações")
		}
	}
	return err
}
