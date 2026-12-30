package migracoes

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"fmt"
	"sort"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
)

// Estado descreve uma versão local ou registrada no banco.
type Estado struct {
	Versao int
	Nome   string
	Estado string
}

const (
	Pendente   = "pendente"
	Aplicada   = "aplicada"
	Divergente = "divergente"
	// Chave exclusiva deste executor, compartilhada entre processos do banco.
	bloqueio = int64(0x545245494e4f5050)
)

// Executar consulta ou aplica as migrações. Não oferece operação de reversão.
func Executar(ctx context.Context, db *sql.DB, diretorio, comando string) ([]Estado, error) {
	if comando != "status" && comando != "up" {
		return nil, errors.New("comando desconhecido; use status ou up")
	}
	arquivos, err := lerArquivos(diretorio)
	if err != nil {
		return nil, err
	}
	conn, err := db.Conn(ctx)
	if err != nil {
		return nil, erroBanco("obter conexão", err)
	}
	defer conn.Close()
	if _, err = conn.ExecContext(ctx, "SET search_path TO public; SET standard_conforming_strings TO on"); err != nil {
		return nil, erroBanco("configurar sessão", err)
	}
	if _, err = conn.ExecContext(ctx, "SELECT pg_advisory_lock($1)", bloqueio); err != nil {
		// Uma resposta perdida pode deixar o bloqueio na sessão.
		_ = conn.Raw(func(any) error { return driver.ErrBadConn })
		return nil, erroBanco("obter bloqueio de migração", err)
	}
	defer liberarBloqueio(conn)

	estados, existe, err := consultar(ctx, conn, arquivos)
	if err != nil {
		return nil, err
	}
	for _, e := range estados {
		if e.Estado == Divergente {
			return estados, errors.New("histórico divergente; aplicação recusada")
		}
	}
	if comando == "status" {
		return estados, nil
	}
	for i, a := range arquivos {
		if estados[i].Estado == Aplicada {
			continue
		}
		if err := aplicar(ctx, conn, a, existe); err != nil {
			return estados, err
		}
		existe = true
		estados[i].Estado = Aplicada
	}
	return estados, nil
}

func liberarBloqueio(conn *sql.Conn) {
	ctx, cancelar := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancelar()
	var liberado bool
	err := conn.QueryRowContext(ctx, "SELECT pg_advisory_unlock($1)", bloqueio).Scan(&liberado)
	if err != nil || !liberado {
		// Não devolva ao pool uma sessão que possa conservar o bloqueio.
		_ = conn.Raw(func(any) error { return driver.ErrBadConn })
	}
}

type registro struct {
	nome, checksum string
}

func consultar(ctx context.Context, conn *sql.Conn, arquivos []arquivo) ([]Estado, bool, error) {
	var existe bool
	if err := conn.QueryRowContext(ctx, "SELECT to_regclass('public.migracoes_aplicadas') IS NOT NULL").Scan(&existe); err != nil {
		return nil, false, erroBanco("consultar controle", err)
	}
	historico := make(map[int]registro)
	if !existe {
		var ocupado bool
		err := conn.QueryRowContext(ctx, `
			SELECT EXISTS (
				SELECT 1 FROM pg_namespace
				WHERE nspname <> 'public' AND nspname <> 'information_schema' AND nspname !~ '^pg_'
				UNION ALL
				SELECT 1 FROM pg_depend
				WHERE refclassid = 'pg_namespace'::regclass
				  AND refobjid = 'public'::regnamespace
				UNION ALL
				SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql'
				UNION ALL
				SELECT 1 FROM pg_largeobject_metadata
			)`).Scan(&ocupado)
		if err != nil {
			return nil, false, erroBanco("verificar banco vazio", err)
		}
		if ocupado {
			return nil, false, errors.New("banco preexistente sem histórico de migrações reconhecido")
		}
	} else {
		rows, err := conn.QueryContext(ctx, "SELECT versao, nome, checksum FROM public.migracoes_aplicadas ORDER BY versao")
		if err != nil {
			return nil, true, erroBanco("ler histórico de migrações", err)
		}
		for rows.Next() {
			var versao int
			var r registro
			if err := rows.Scan(&versao, &r.nome, &r.checksum); err != nil {
				rows.Close()
				return nil, true, erroBanco("ler histórico de migrações", err)
			}
			if _, duplicado := historico[versao]; duplicado || versao < 1 {
				rows.Close()
				return nil, true, errors.New("histórico de migrações inválido")
			}
			historico[versao] = r
		}
		err = rows.Err()
		rows.Close()
		if err != nil {
			return nil, true, erroBanco("ler histórico de migrações", err)
		}
		if len(historico) == 0 {
			return nil, true, errors.New("tabela de controle vazia sem histórico reconhecido")
		}
	}
	estados := make([]Estado, 0, len(arquivos)+len(historico))
	lacuna := false
	for _, a := range arquivos {
		r, aplicado := historico[a.versao]
		e := Estado{a.versao, a.nome, Pendente}
		if !aplicado {
			lacuna = true
		} else {
			if lacuna || r.nome != a.nome || r.checksum != a.checksum {
				e.Estado = Divergente
			} else {
				e.Estado = Aplicada
			}
			delete(historico, a.versao)
		}
		estados = append(estados, e)
	}
	for versao := range historico {
		// Não exiba nomes provenientes de um histórico não reconhecido.
		estados = append(estados, Estado{Versao: versao, Estado: Divergente})
	}
	sort.Slice(estados, func(i, j int) bool { return estados[i].Versao < estados[j].Versao })
	return estados, existe, nil
}

func aplicar(ctx context.Context, conn *sql.Conn, a arquivo, existe bool) error {
	tx, err := conn.BeginTx(ctx, nil)
	if err != nil {
		return erroBanco("iniciar transação", err)
	}
	defer tx.Rollback()
	if !existe {
		_, err = tx.ExecContext(ctx, `CREATE TABLE public.migracoes_aplicadas (
			versao bigint PRIMARY KEY CHECK (versao > 0),
			nome text NOT NULL,
			checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
			aplicada_em timestamptz NOT NULL DEFAULT now()
		)`)
		if err != nil {
			return erroBanco("criar controle de migrações", err)
		}
	}
	if _, err = tx.ExecContext(ctx, a.sql); err != nil {
		return erroBanco("aplicar "+a.nome, err)
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO public.migracoes_aplicadas (versao, nome, checksum) VALUES ($1, $2, $3)", a.versao, a.nome, a.checksum); err != nil {
		return erroBanco("registrar "+a.nome, err)
	}
	if err = tx.Commit(); err != nil {
		return erroBanco("confirmar "+a.nome, err)
	}
	return nil
}

func erroBanco(acao string, err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		return fmt.Errorf("falha ao %s (SQLSTATE %s)", acao, pg.Code)
	}
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return fmt.Errorf("falha ao %s (operação cancelada ou tempo excedido)", acao)
	}
	return fmt.Errorf("falha ao %s", acao)
}
