package financeiro

import (
	"database/sql"
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"
	"treinopp/backend/internal/web"
)

func responderErro(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errInvalido):
		web.Error(w, 400, "dados_invalidos", "Dados inválidos.")
	case errors.Is(err, errProibido):
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
	case errors.Is(err, sql.ErrNoRows):
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
	case errors.Is(err, errConflito):
		web.Error(w, 409, "conflito", "Operação em conflito.")
	default:
		var pg *pgconn.PgError
		if errors.As(err, &pg) && (pg.Code == "23505" || pg.Code == "23P01") {
			web.Error(w, 409, "conflito", "Operação em conflito.")
			return
		}
		web.Error(w, 500, "erro_interno", "Erro interno.")
	}
}
