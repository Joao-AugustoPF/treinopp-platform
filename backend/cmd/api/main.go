package main

import (
	"context"
	"fmt"
	"log/slog"
	"net"
	"os"
	"os/signal"
	"strconv"
	"syscall"

	"treinopp/backend/internal/rotinas"
	"treinopp/backend/internal/servidor"
)

func address(port string) (string, error) {
	if port == "" {
		port = "8080"
	}
	for _, c := range port {
		if c < '0' || c > '9' {
			return "", fmt.Errorf("PORT inválida: informe uma porta entre 1 e 65535")
		}
	}
	n, err := strconv.Atoi(port)
	if err != nil || n < 1 || n > 65535 {
		return "", fmt.Errorf("PORT inválida: informe uma porta entre 1 e 65535")
	}
	return net.JoinHostPort("127.0.0.1", strconv.Itoa(n)), nil
}

func run(ctx context.Context) error {
	addr, err := address(os.Getenv("PORT"))
	if err != nil {
		return err
	}
	handler, db, err := configure(ctx)
	if err != nil {
		return err
	}
	if db != nil {
		defer db.Close()
	}
	if rotinas.UmaVez() {
		if db == nil {
			return fmt.Errorf("rotinas exigem configuração do banco")
		}
		return nil
	}
	return servidor.Servir(ctx, addr, expoWeb(handler, os.Getenv("EXPO_WEB_LOCAL") == "1"), "api")
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stderr, nil)))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx); err != nil {
		slog.Error("falha_api")
		os.Exit(1)
	}
}
