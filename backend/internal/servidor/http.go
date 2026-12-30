package servidor

import (
	"context"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net"
	"net/http"
	"time"
	_ "time/tzdata"

	"treinopp/backend/internal/httpapi"
)

func Servir(ctx context.Context, addr string, handler http.Handler, nome string) error {
	listener, err := net.Listen("tcp", addr)
	if err != nil {
		return fmt.Errorf("abrir %s: %w", addr, err)
	}
	logger := slog.Default()
	server := &http.Server{
		Handler:           httpapi.Diagnostics(handler, logger),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       60 * time.Second,
		WriteTimeout:      65 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    64 << 10,
		ErrorLog:          log.New(serverLog{logger}, "", 0),
	}
	done := make(chan error, 1)
	go func() { done <- server.Serve(listener) }()
	logger.Info(nome + "_iniciado")
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdown); err != nil {
			_ = server.Close()
			return fmt.Errorf("encerrar servidor: %w", err)
		}
		err := <-done
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	}
}

// O servidor HTTP pode incluir dados da requisição em suas mensagens de erro.
type serverLog struct{ logger *slog.Logger }

func (l serverLog) Write(message []byte) (int, error) {
	l.logger.Warn("falha_servidor_http")
	return len(message), nil
}
