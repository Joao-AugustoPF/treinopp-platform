package httpapi

import (
	"bufio"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"time"
)

const slowRequestThreshold = 2 * time.Second

// Diagnostics registra somente códigos, duração e grupos conhecidos.
func Diagnostics(next http.Handler, logger *slog.Logger) http.Handler {
	return diagnostics(next, logger, time.Now, slowRequestThreshold)
}

func diagnostics(next http.Handler, logger *slog.Logger, now func() time.Time, slow time.Duration) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := now()
		response := &statusWriter{ResponseWriter: w}
		defer func() {
			failure := recover()
			status := response.status
			if status == 0 {
				status = http.StatusOK
				if failure != nil {
					status = http.StatusInternalServerError
				}
			}
			duration := now().Sub(start)
			if status >= 500 || duration >= slow {
				event := "requisicao_lenta"
				if status >= 500 {
					event = "requisicao_5xx"
				}
				logger.Warn(event, "codigo", status, "duracao_ms", duration.Milliseconds(), "grupo", operationGroup(r.URL.Path))
			}
			if failure != nil {
				panic(failure)
			}
		}()
		next.ServeHTTP(response, r)
	})
}

func operationGroup(path string) string {
	switch {
	case path == "/healthz":
		return "saude"
	case path == "/readyz":
		return "prontidao"
	case path == "/mercadopago/webhook":
		return "pagamento"
	case strings.HasPrefix(path, "/midia/"):
		return "midia"
	case strings.HasPrefix(path, "/v1/academias/"):
		// O segmento seguinte ao identificador só é usado para selecionar grupos fixos.
		parts := strings.SplitN(strings.TrimPrefix(path, "/v1/academias/"), "/", 3)
		if len(parts) < 2 {
			return "cadastro"
		}
		switch parts[1] {
		case "alunos":
			return "cadastro"
		case "equipe", "vinculos", "minhas-reservas":
			return "acesso"
		case "aulas", "reservas", "treinadores":
			return "agenda"
		case "exercicios", "modelos-treino", "equipamentos-treino", "treinos", "avaliacoes":
			return "treinos"
		case "planos", "assinaturas", "mensalidades", "pagamentos":
			return "financeiro"
		case "mercadopago":
			return "pagamento"
		case "arquivos":
			return "arquivos"
		case "perfil", "comunidade":
			return "social"
		case "notificacoes", "dispositivos", "comunicados":
			return "avisos"
		}
		return "api"
	case path == "/v1/me", strings.HasPrefix(path, "/v1/equipe/"):
		return "acesso"
	case path == "/v1/academias", strings.HasPrefix(path, "/v1/convites/"):
		return "cadastro"
	case strings.HasPrefix(path, "/v1/"):
		return "api"
	default:
		return "outros"
	}
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

func (w *statusWriter) WriteHeader(status int) {
	if w.status != 0 {
		return
	}
	if status >= 200 || status == http.StatusSwitchingProtocols {
		w.status = status
	}
	w.ResponseWriter.WriteHeader(status)
}

func (w *statusWriter) Write(body []byte) (int, error) {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return w.ResponseWriter.Write(body)
}

func (w *statusWriter) FlushError() error {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return http.NewResponseController(w.ResponseWriter).Flush()
}

func (w *statusWriter) Flush() { _ = w.FlushError() }

func (w *statusWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	return http.NewResponseController(w.ResponseWriter).Hijack()
}

func (w *statusWriter) Push(target string, options *http.PushOptions) error {
	if pusher, ok := w.ResponseWriter.(http.Pusher); ok {
		return pusher.Push(target, options)
	}
	return http.ErrNotSupported
}
