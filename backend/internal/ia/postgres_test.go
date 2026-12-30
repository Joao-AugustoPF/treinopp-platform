package ia

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

// Executado pela QA somente no PostgreSQL temporário criado pelo ensaio.
func TestIntegracaoCotaPostgres(t *testing.T) {
	if os.Getenv("IA_TESTE_ISOLADO") != "1" {
		t.Skip("PostgreSQL isolado disponível apenas na integração da QA")
	}
	endereco, err := url.Parse(os.Getenv("IA_TEST_DATABASE_URL"))
	if err != nil || endereco.Scheme != "postgres" || endereco.Hostname() != "127.0.0.1" || endereco.Path != "/treinopp_teste" || endereco.User == nil || endereco.User.Username() != "treinopp_teste" {
		t.Fatal("destino de ensaio recusado")
	}
	db, err := sql.Open("pgx", endereco.String())
	if err != nil {
		t.Fatal("banco de ensaio indisponível")
	}
	t.Cleanup(func() { db.Close() })
	var identidade string
	if err := db.QueryRow(`SELECT current_database() || '|' || current_user`).Scan(&identidade); err != nil || identidade != "treinopp_teste|treinopp_teste" {
		t.Fatal("identidade do banco recusada")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	criar := func(papel string) (int64, int64) {
		t.Helper()
		var academia, usuario int64
		if err := db.QueryRowContext(ctx, `INSERT INTO academias (nome) VALUES ('IA ensaio') RETURNING id`).Scan(&academia); err != nil {
			t.Fatal("falha criando espaço de ensaio")
		}
		t.Cleanup(func() {
			for _, tabela := range []string{"ia_metricas_diarias", "ia_consumo_diario", "ia_configuracoes", "papeis_do_vinculo", "vinculos"} {
				if _, err := db.Exec(`DELETE FROM `+tabela+` WHERE academia_id=$1`, academia); err != nil {
					t.Errorf("falha limpando %s", tabela)
				}
			}
			if usuario != 0 {
				if _, err := db.Exec(`DELETE FROM usuarios WHERE id=$1`, usuario); err != nil {
					t.Error("falha limpando usuário de ensaio")
				}
			}
			if _, err := db.Exec(`DELETE FROM academias WHERE id=$1`, academia); err != nil {
				t.Error("falha limpando espaço de ensaio")
			}
		})
		if err := db.QueryRowContext(ctx, `INSERT INTO usuarios (issuer,subject) VALUES ('ia-qa-interno',$1) RETURNING id`, fmt.Sprint(academia)).Scan(&usuario); err != nil {
			t.Fatal("falha criando usuário de ensaio")
		}
		if _, err := db.ExecContext(ctx, `INSERT INTO vinculos (academia_id,usuario_id) VALUES ($1,$2)`, academia, usuario); err != nil {
			t.Fatal("falha criando vínculo")
		}
		if _, err := db.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel) VALUES ($1,$2,$3)`, academia, usuario, papel); err != nil {
			t.Fatal("falha criando papel")
		}
		return academia, usuario
	}
	a, u := criar("admin")
	b, recepcao := criar("recepcao")
	if _, err := db.ExecContext(ctx, `INSERT INTO ia_configuracoes (academia_id,provedor,respostas,treinos) VALUES ($1,'openai',true,true),($2,'openai',true,true)`, a, b); err != nil {
		t.Fatal("falha configurando ensaio")
	}
	var chamadas atomic.Int32
	client := &http.Client{Transport: transporte(func(*http.Request) (*http.Response, error) {
		chamadas.Add(1)
		return &http.Response{StatusCode: 200, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(`{"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":"Ensaio"}]}]}`))}, nil
	})}
	s := &Servico{provedores: map[string]provedor{"openai": {"openai", "https://teste.invalid", "teste", "teste", client}}, percentual: 100, limite: 3}
	if _, err := s.Gerar(ctx, db, a, recepcao, "resposta", "instrução", "entrada"); !errors.Is(err, ErrAcesso) {
		t.Fatal("acesso cruzado aceito")
	}
	if _, err := s.Gerar(ctx, db, b, recepcao, "treino", "instrução", "entrada"); !errors.Is(err, ErrAcesso) {
		t.Fatal("recepção gerou treino")
	}
	s.percentual = 0
	if _, err := s.Gerar(ctx, db, b, recepcao, "resposta", "instrução", "entrada"); !errors.Is(err, ErrDesabilitada) {
		t.Fatal("resposta sem liberação foi admitida")
	}
	s.percentual = 100
	var sucessos, cotas, outros atomic.Int32
	var grupo sync.WaitGroup
	for i := 0; i < 12; i++ {
		grupo.Add(1)
		go func() {
			defer grupo.Done()
			texto, err := s.Gerar(ctx, db, a, u, "resposta", "instrução", "entrada")
			switch {
			case err == nil && texto == "Ensaio":
				sucessos.Add(1)
			case errors.Is(err, ErrCota):
				cotas.Add(1)
			default:
				outros.Add(1)
			}
		}()
	}
	grupo.Wait()
	if sucessos.Load() != 3 || cotas.Load() != 9 || outros.Load() != 0 || chamadas.Load() != 3 {
		t.Fatal("reserva concorrente excedeu a cota ou falhou")
	}
	if _, err := s.Gerar(ctx, db, b, recepcao, "resposta", "instrução", "entrada"); err != nil {
		t.Fatal("cota de outro espaço afetada")
	}
	var tentativas, concluidas int
	if err := db.QueryRowContext(ctx, `SELECT tentativas,sucessos FROM ia_metricas_diarias WHERE academia_id=$1 AND provedor='openai' AND finalidade='resposta'`, a).Scan(&tentativas, &concluidas); err != nil || tentativas != 3 || concluidas != 3 {
		t.Fatal("métricas inconsistentes")
	}
}
