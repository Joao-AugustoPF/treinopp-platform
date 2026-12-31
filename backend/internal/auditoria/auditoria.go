// Package auditoria registra ações autenticadas da equipe sem copiar corpos ou URLs.
package auditoria

import (
	"context"
	"database/sql"
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
)

// O padrão do ServeMux contém os nomes dos parâmetros, nunca seus valores.
func recurso(r *http.Request) (string, *int64) {
	if r.Pattern == r.Method+" /v1/academias/{id}" {
		return "academia", nil
	}
	_, path, ok := strings.Cut(r.Pattern, " /v1/academias/{id}/")
	if !ok || path == "assinaturas/{assinaturaId}/movimentos/previsao" {
		return "", nil
	}
	var alvo *int64
	for _, parte := range strings.Split(path, "/") {
		if strings.HasPrefix(parte, "{") && strings.HasSuffix(parte, "Id}") {
			n, err := strconv.ParseInt(r.PathValue(strings.Trim(parte, "{}")), 10, 64)
			if err == nil && n > 0 {
				alvo = &n
			}
		}
	}
	return path, alvo
}

type resposta struct {
	http.ResponseWriter
	registrar func([]byte)
	criacao   bool
}

func (w *resposta) Unwrap() http.ResponseWriter { return w.ResponseWriter }
func (w *resposta) WriteHeader(status int) {
	if w.registrar != nil && status >= 200 {
		switch {
		case status == http.StatusCreated && w.Header().Get("Content-Type") == "application/json":
			w.criacao = true
		case status < 300:
			w.registrar(nil)
			w.registrar = nil
		default:
			w.registrar = nil
		}
	}
	w.ResponseWriter.WriteHeader(status)
}
func (w *resposta) Write(p []byte) (int, error) {
	if w.registrar != nil {
		if w.criacao {
			w.registrar(p)
			w.registrar = nil
		} else {
			w.WriteHeader(http.StatusOK)
		}
	}
	return w.ResponseWriter.Write(p)
}

// Apenas cadastros com resposta curta de identificador. Não reter o corpo.
func criado(rota string, dados []byte) *int64 {
	if len(dados) == 0 || len(dados) > 1024 {
		return nil
	}
	switch rota {
	case "central/redes", "alunos", "treinadores", "aulas", "aulas/series", "modelos-treino", "treinos", "planos", "assinaturas", "produtos", "vendas", "despesas", "exercicios":
		var resposta struct {
			ID int64 `json:"id"`
		}
		if json.Unmarshal(dados, &resposta) == nil && resposta.ID > 0 {
			return &resposta.ID
		}
	}
	return nil
}

func Registrar(db *sql.DB, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case "POST", "PUT", "PATCH", "DELETE":
		default:
			next.ServeHTTP(w, r)
			return
		}
		out := &resposta{ResponseWriter: w, registrar: func(dados []byte) {
			rota, id := recurso(r)
			if id == nil {
				id = criado(rota, dados)
			}
			unidade, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
			if err != nil || unidade <= 0 || rota == "" || acesso.UserID(r) <= 0 {
				return
			}
			// Não repetir a operação de negócio se a gravação da trilha falhar.
			ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 2*time.Second)
			defer cancel()
			_, err = db.ExecContext(ctx, `INSERT INTO auditoria_equipe(academia_id,usuario_id,papel,metodo,rota,recurso_id)
    SELECT v.academia_id,v.usuario_id,p.papel,$3,$4,$5
    FROM vinculos v JOIN papeis_do_vinculo p USING(academia_id,usuario_id)
    WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo AND p.papel IN ('admin','recepcao','treinador')
    ORDER BY CASE p.papel WHEN 'admin' THEN 1 WHEN 'treinador' THEN 2 ELSE 3 END LIMIT 1`,
				unidade, acesso.UserID(r), r.Method, rota, id)
			if err != nil {
				slog.Error("falha_auditoria_equipe", "metodo", r.Method, "rota", rota)
			}
		}}
		next.ServeHTTP(out, r)
		if out.registrar != nil {
			out.registrar(nil)
		}
	})
}
