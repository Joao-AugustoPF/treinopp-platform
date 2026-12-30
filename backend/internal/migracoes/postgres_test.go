package migracoes

import (
	"context"
	"database/sql"
	"fmt"
	"net"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func TestPostgres(t *testing.T) {
	conexao := os.Getenv("TREINOPP_URL_MIGRACOES")
	marca := os.Getenv("TREINOPP_ENSAIO_MIGRACOES")
	if conexao == "" && marca == "" {
		t.Skip("execute node internal/migracoes/ensaio.mjs em backend para o ensaio descartável")
	}
	u, err := url.Parse(conexao)
	if err != nil || u.Scheme != "postgres" || u.User == nil ||
		u.User.Username() != "treinopp_ensaio" || net.ParseIP(u.Hostname()) == nil ||
		!net.ParseIP(u.Hostname()).IsLoopback() ||
		!regexp.MustCompile(`^/treinopp_mig_[0-9a-f]{24}$`).MatchString(u.Path) ||
		!regexp.MustCompile(`^[0-9a-f]{48}$`).MatchString(marca) {
		t.Fatal("guarda do banco descartável inválida")
	}
	db, err := sql.Open("pgx", conexao)
	if err != nil {
		t.Fatal("configuração do ensaio inválida")
	}
	defer db.Close()
	ctx, cancelar := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancelar()
	var banco, usuario, propriedade string
	err = db.QueryRowContext(ctx, `SELECT current_database(), current_user,
		current_setting('treinopp_ensaio.propriedade', true)`).Scan(&banco, &usuario, &propriedade)
	if err != nil || "/"+banco != u.Path || usuario != "treinopp_ensaio" || propriedade != marca {
		t.Fatal("não foi possível confirmar a propriedade do banco descartável")
	}
	// Todos os comandos que escrevem ocorrem depois da confirmação de propriedade.
	executarSQL := func(sql string) {
		t.Helper()
		if _, err := db.ExecContext(ctx, sql); err != nil {
			t.Fatal("falha ao preparar ou consultar o ensaio")
		}
	}
	contar := func(consulta string, esperado int) {
		t.Helper()
		var n int
		if err := db.QueryRowContext(ctx, consulta).Scan(&n); err != nil || n != esperado {
			t.Fatalf("contagem do ensaio inválida, esperado %d", esperado)
		}
	}
	origem := filepath.Join("..", "..", "db", "migrations")
	copia := t.TempDir()
	entradas, err := os.ReadDir(origem)
	if err != nil {
		t.Fatal(err)
	}
	quantidade := 0
	for _, entrada := range entradas {
		if !strings.HasSuffix(entrada.Name(), ".up.sql") {
			continue
		}
		dados, err := os.ReadFile(filepath.Join(origem, entrada.Name()))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(copia, entrada.Name()), dados, 0600); err != nil {
			t.Fatal(err)
		}
		quantidade++
	}
	// Um esquema sem histórico não pode ser adotado.
	executarSQL("CREATE TABLE public.esquema_parcial (id int)")
	if _, err := Executar(ctx, db, copia, "up"); err == nil {
		t.Fatal("banco preexistente foi aceito")
	}
	executarSQL("DROP TABLE public.esquema_parcial")

	estados, err := Executar(ctx, db, copia, "status")
	if err != nil || len(estados) != quantidade {
		t.Fatal("estado inicial inválido")
	}
	for _, e := range estados {
		if e.Estado != Pendente {
			t.Fatal("a migração inicial deve estar pendente")
		}
	}
	total := len(estados)
	statusCLI := func(esperado string) {
		t.Helper()
		cmd := exec.CommandContext(ctx, "go", "run", "./cmd/migrate", "status")
		cmd.Dir = filepath.Join("..", "..")
		cmd.Env = append(os.Environ(), "DATABASE_URL="+conexao)
		saida, err := cmd.Output()
		if err != nil || strings.Count(string(saida), "\t"+esperado+"\t") != total {
			t.Fatal("estado retornado pela CLI inválido")
		}
	}
	statusCLI(Pendente)
	// Dois processos independentes disputam o mesmo bloqueio de sessão.
	var grupo sync.WaitGroup
	inicio := make(chan struct{})
	resultados := make(chan error, 2)
	for range 2 {
		grupo.Add(1)
		go func() {
			defer grupo.Done()
			<-inicio
			cmd := exec.CommandContext(ctx, "go", "run", "./cmd/migrate", "up")
			cmd.Dir = filepath.Join("..", "..")
			cmd.Env = append(os.Environ(), "DATABASE_URL="+conexao)
			resultados <- cmd.Run()
		}()
	}
	close(inicio)
	grupo.Wait()
	close(resultados)
	for err := range resultados {
		if err != nil {
			t.Fatalf("aplicação concorrente falhou: %v", err)
		}
	}
	statusCLI(Aplicada)
	contar("SELECT count(*) FROM public.migracoes_aplicadas", total)
	var antes, depois time.Time
	if err := db.QueryRowContext(ctx, "SELECT max(aplicada_em) FROM public.migracoes_aplicadas").Scan(&antes); err != nil {
		t.Fatal("não foi possível consultar o histórico")
	}
	estados, err = Executar(ctx, db, copia, "up")
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range estados {
		if e.Estado != Aplicada {
			t.Fatal("reexecução deixou migração não aplicada")
		}
	}
	if err := db.QueryRowContext(ctx, "SELECT max(aplicada_em) FROM public.migracoes_aplicadas").Scan(&depois); err != nil || !antes.Equal(depois) {
		t.Fatal("reexecução alterou o histórico")
	}

	primeiro := filepath.Join(copia, estados[0].Nome)
	original, err := os.ReadFile(primeiro)
	if err != nil {
		t.Fatal(err)
	}
	alterado := strings.Replace(string(original), "BEGIN;", "BEGIN;\n-- alteração de ensaio", 1)
	if err := os.WriteFile(primeiro, []byte(alterado), 0600); err != nil {
		t.Fatal(err)
	}
	estados, err = Executar(ctx, db, copia, "status")
	if err == nil || len(estados) == 0 || estados[0].Estado != Divergente {
		t.Fatal("checksum alterado não foi identificado")
	}
	if _, err := Executar(ctx, db, copia, "up"); err == nil {
		t.Fatal("histórico divergente foi aceito")
	}
	if err := os.WriteFile(primeiro, original, 0600); err != nil {
		t.Fatal(err)
	}
	falha := filepath.Join(copia, fmt.Sprintf("%03d_falha.up.sql", total+1))
	if err := os.WriteFile(falha, []byte("BEGIN; CREATE TABLE public.tabela_que_deve_reverter (id int); SELECT coluna_inexistente; COMMIT;"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := Executar(ctx, db, copia, "up"); err == nil {
		t.Fatal("migração com erro foi aceita")
	}
	contar("SELECT count(*) FROM public.migracoes_aplicadas", total)
	contar("SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = 'tabela_que_deve_reverter'", 0)
}
