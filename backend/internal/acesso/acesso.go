package acesso

import (
	"context"
	"database/sql"
	"net/http"
	"strconv"

	"treinopp/backend/internal/web"
)

type userKey struct{}

func UserID(r *http.Request) int64 {
	id, _ := r.Context().Value(userKey{}).(int64)
	return id
}

func Require(w http.ResponseWriter, r *http.Request, db *sql.DB, roles ...string) (academiaID, usuarioID int64, ok bool) {
	usuarioID = UserID(r)
	if usuarioID == 0 {
		web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
		return 0, 0, false
	}
	academiaID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || academiaID <= 0 {
		web.Error(w, 400, "id_invalido", "Academia inválida.")
		return 0, 0, false
	}
	rows, err := db.QueryContext(r.Context(), `SELECT p.papel FROM vinculos v
		JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id
		WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo`, academiaID, usuarioID)
	if err != nil {
		web.Error(w, 500, "erro_interno", "Erro interno.")
		return 0, 0, false
	}
	defer rows.Close()
	allowed := false
	for rows.Next() {
		var role sql.NullString
		if err := rows.Scan(&role); err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return 0, 0, false
		}
		for _, wanted := range roles {
			if role.Valid && role.String == wanted {
				allowed = true
			}
		}
		if len(roles) == 0 && role.Valid {
			allowed = true
		}
	}
	if err := rows.Err(); err != nil {
		web.Error(w, 500, "erro_interno", "Erro interno.")
		return 0, 0, false
	}
	if !allowed {
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
		return 0, 0, false
	}
	return academiaID, usuarioID, true
}

func withUser(ctx context.Context, id int64) context.Context {
	return context.WithValue(ctx, userKey{}, id)
}
