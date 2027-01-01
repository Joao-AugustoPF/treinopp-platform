// O serviço de mensagens é o único processo que lê as credenciais dos canais.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"treinopp/backend/internal/auditoria"
	"treinopp/backend/internal/httpapi"
	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/rotinas"
	"treinopp/backend/internal/servidor"
	"treinopp/backend/internal/whatsapp"
)

func executar(ctx context.Context) error {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}
	n, err := strconv.ParseUint(port, 10, 16)
	if err != nil || n == 0 {
		return errors.New("porta inválida")
	}
	verifier, db, err := servidor.Abrir(ctx)
	if err != nil {
		return err
	}
	if db == nil {
		return errors.New("banco e identidade obrigatórios")
	}
	defer db.Close()
	wa, err := whatsapp.Novo()
	if err != nil {
		return err
	}
	publico, privado := http.NewServeMux(), http.NewServeMux()
	wa.Registrar(privado, publico, db)
	inteligencia, err := ia.Novo()
	if err != nil {
		return err
	}
	whatsapp.RegistrarAtendimento(privado, db)
	whatsapp.RegistrarRespostas(privado, db, inteligencia)
	wa.RegistrarAutomacao(privado, db)
	wa.RegistrarAssistentes(privado, db)
	err = rotinas.Agendar(ctx, rotinas.Tarefa{Nome: "acompanhamento", Intervalo: 5 * time.Minute, Executar: func(ctx context.Context) (int, error) { return whatsapp.AcompanharAlunos(ctx, db) }},
		rotinas.Tarefa{Nome: "assistentes", Intervalo: 3 * time.Second, Executar: func(ctx context.Context) (int, error) { return wa.ProcessarAssistentes(ctx, db, inteligencia) }}, rotinas.Tarefa{Nome: "mensagens", Intervalo: time.Minute, Executar: func(ctx context.Context) (int, error) {
			return wa.ProcessarAutomacao(ctx, db, 25)
		}}, rotinas.Tarefa{Nome: "triagem", Intervalo: 3 * time.Second, Executar: func(ctx context.Context) (int, error) { return wa.ProcessarTriagens(ctx, db, inteligencia) }})
	if err != nil || rotinas.UmaVez() {
		return err
	}
	publico.Handle("/v1/", verifier.Middleware(db, auditoria.Registrar(db, privado)))
	publico.Handle("/", httpapi.NewHandler(db))
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		limite, parar := context.WithTimeout(r.Context(), 45*time.Second)
		defer parar()
		publico.ServeHTTP(w, r.WithContext(limite))
	})
	return servidor.Servir(ctx, net.JoinHostPort("127.0.0.1", port), handler, "mensagens")
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stderr, nil)))
	ctx, parar := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer parar()
	if err := executar(ctx); err != nil {
		slog.Error("falha_mensagens")
		os.Exit(1)
	}
}
