package rotinas

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"
)

func TestRepeticaoSemSobreposicao(t *testing.T) {
	ctx, parar := context.WithCancel(t.Context())
	defer parar()
	var ativas, total atomic.Int32
	fim := make(chan struct{})
	Iniciar(ctx, "ensaio", time.Millisecond, func(lote context.Context) (int, error) {
		if ativas.Add(1) != 1 {
			t.Error("duas execuções concorrentes")
		}
		defer ativas.Add(-1)
		if _, ok := lote.Deadline(); !ok {
			t.Error("execução sem prazo")
		}
		switch total.Add(1) {
		case 1:
			time.Sleep(5 * time.Millisecond)
			return 0, errors.New("falha de ensaio")
		case 2:
			parar()
			<-lote.Done()
			close(fim)
		default:
			t.Error("executou depois do cancelamento")
		}
		return 1, nil
	})
	select {
	case <-fim:
	case <-time.After(3 * time.Second):
		t.Fatal("não repetiu a rotina com falha")
	}
	if total.Load() != 2 {
		t.Fatal("número de tentativas incorreto")
	}
}
