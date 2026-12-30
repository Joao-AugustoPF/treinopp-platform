// Package rotinas executa um lote por vez em cada processo. Cada tarefa reserva
// seu trabalho no banco, inclusive se existirem outras réplicas em execução.
package rotinas

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"time"
)

type Lote func(context.Context) (int, error)

// Iniciar respeita o desligamento do serviço e nunca sobrepõe duas chamadas locais.
func Iniciar(ctx context.Context, nome string, intervalo time.Duration, executar Lote) {
	go func() {
		espera := time.NewTimer(intervalo)
		defer espera.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-espera.C:
				if ctx.Err() != nil {
					return
				}
				limite, parar := context.WithTimeout(ctx, 2*time.Minute)
				n, err := executar(limite)
				parar()
				if ctx.Err() != nil {
					return
				}
				if err != nil {
					slog.Warn("falha_rotina", "rotina", nome, "processados", n)
				} else if n > 0 {
					slog.Info("rotina_executada", "rotina", nome, "processados", n)
				}
				espera.Reset(intervalo)
			}
		}
	}()
}

type Tarefa struct {
	Nome      string
	Intervalo time.Duration
	Executar  Lote
}

// UmaVez permite executar uma rodada por CLI, inclusive no ensaio sem relógio.
func UmaVez() bool {
	return len(os.Args) == 2 && os.Args[1] == "-uma-vez"
}

func Agendar(ctx context.Context, tarefas ...Tarefa) error {
	if UmaVez() {
		var falhas error
		for _, tarefa := range tarefas {
			prazo, parar := context.WithTimeout(ctx, 2*time.Minute)
			_, err := tarefa.Executar(prazo)
			parar()
			if err != nil {
				falhas = errors.Join(falhas, err)
			}
		}
		return falhas
	}
	if os.Getenv("TREINOPP_PAUSAR_ROTINAS") != "1" && ctx.Done() != nil {
		for _, tarefa := range tarefas {
			Iniciar(ctx, tarefa.Nome, tarefa.Intervalo, tarefa.Executar)
		}
	}
	return nil
}
