// Comando exclusivo do operador. O painel nunca recebe acesso ao banco.
package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func main() {
	ctx, cancelar := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelar()
	mensagem, err := executar(ctx, os.Args[1:], os.Getenv("DATABASE_URL"))
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println(mensagem)
}

func executar(ctx context.Context, args []string, url string) (string, error) {
	if len(args) != 3 || (args[0] != "liberar" && args[0] != "revogar") ||
		(args[2] != "academia" && args[2] != "personal") {
		return "", errors.New("use liberacao liberar|revogar <número da conta> academia|personal")
	}
	conta, err := strconv.ParseInt(args[1], 10, 64)
	if err != nil || conta <= 0 {
		return "", errors.New("número de conta inválido")
	}
	if strings.TrimSpace(url) == "" {
		return "", errors.New("configure DATABASE_URL explicitamente")
	}
	db, err := sql.Open("pgx", url)
	if err != nil {
		return "", errors.New("configuração do banco inválida")
	}
	defer db.Close()
	consulta := `INSERT INTO liberacoes_espacos (usuario_id, tipo)
		SELECT id, $2 FROM usuarios WHERE id=$1 ON CONFLICT DO NOTHING`
	sucesso, semMudanca := "Uma criação liberada.", "Conta inexistente ou já liberada para este tipo."
	if args[0] == "revogar" {
		consulta = `UPDATE liberacoes_espacos SET revogada_em=now()
			WHERE usuario_id=$1 AND tipo=$2 AND academia_id IS NULL AND revogada_em IS NULL`
		sucesso, semMudanca = "Liberação revogada.", "Não há liberação pendente para essa conta e tipo."
	}
	res, err := db.ExecContext(ctx, consulta, conta, args[2])
	if err != nil {
		return "", errors.New("falha ao alterar a liberação. Verifique a conexão e as migrações")
	}
	n, err := res.RowsAffected()
	if err != nil {
		return "", errors.New("não foi possível confirmar o resultado")
	}
	if n == 0 {
		return "", errors.New(semMudanca)
	}
	return sucesso, nil
}
