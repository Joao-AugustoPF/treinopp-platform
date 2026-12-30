// O comando processa a fila de avisos no servidor.
package main

import (
	"context"
	"database/sql"
	"flag"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
	"treinopp/backend/internal/avisos"
)

func main() {
	enviar := flag.Bool("habilitar-expo", false, "habilitar envio externo ao Expo")
	repetir := flag.Bool("repetir", false, "processar continuamente")
	flag.Parse()
	if *enviar && os.Getenv("AVISOS_EXPO_HABILITADO") != "true" {
		log.Fatal("envio desabilitado; exige -habilitar-expo e AVISOS_EXPO_HABILITADO=true")
	}
	if os.Getenv("DATABASE_URL") == "" {
		log.Fatal("DATABASE_URL obrigatória")
	}
	db, err := sql.Open("pgx", os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal("configuração de banco inválida")
	}
	defer db.Close()
	db.SetMaxOpenConns(5)
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	var transporte avisos.Transporte
	if *enviar {
		transporte = avisos.NovoExpo()
	}
	for {
		if err = avisos.Preparar(ctx, db); err != nil {
			log.Fatal("falha ao preparar avisos")
		}
		for transporte != nil {
			var processou bool
			processou, err = avisos.ProcessarUma(ctx, db, transporte)
			if err != nil {
				log.Fatal("falha ao processar fila")
			}
			if !processou {
				break
			}
		}
		if !*repetir {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Minute):
		}
	}
}
