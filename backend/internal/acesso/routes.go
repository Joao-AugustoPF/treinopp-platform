package acesso

import (
	"database/sql"
	"net/http"
	"strconv"

	"treinopp/backend/internal/web"
)

type vinculo struct {
	Tipo        string   `json:"tipo"`
	AcademiaID  int64    `json:"academiaId"`
	Nome        string   `json:"nome"`
	Papeis      []string `json:"papeis"`
	AlunoID     *int64   `json:"alunoId,omitempty"`
	TreinadorID *int64   `json:"treinadorId,omitempty"`
}

func Register(mux *http.ServeMux, db *sql.DB) {
	registrarEquipe(mux, db)
	registrarPedidosExclusao(mux, db)
	mux.HandleFunc("GET /v1/me", func(w http.ResponseWriter, r *http.Request) {
		id := UserID(r)
		if id == 0 {
			web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
			return
		}
		rows, err := db.QueryContext(r.Context(), `SELECT a.id,a.nome,a.tipo,p.papel,al.id,t.id FROM vinculos v
			JOIN academias a ON a.id=v.academia_id
			JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id
			LEFT JOIN alunos al ON al.academia_id=v.academia_id AND al.usuario_id=v.usuario_id
			LEFT JOIN treinadores t ON t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id AND t.status<>'inativo'
			WHERE v.usuario_id=$1 AND v.ativo ORDER BY a.id,p.papel`, id)
		if err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		defer rows.Close()
		vinculos := make([]vinculo, 0)
		for rows.Next() {
			var academiaID int64
			var nome, tipo string
			var papel sql.NullString
			var alunoID, treinadorID sql.NullInt64
			if err := rows.Scan(&academiaID, &nome, &tipo, &papel, &alunoID, &treinadorID); err != nil {
				web.Error(w, 500, "erro_interno", "Erro interno.")
				return
			}
			if len(vinculos) == 0 || vinculos[len(vinculos)-1].AcademiaID != academiaID {
				v := vinculo{AcademiaID: academiaID, Nome: nome, Tipo: tipo, Papeis: []string{}}
				if alunoID.Valid {
					v.AlunoID = &alunoID.Int64
				}
				if treinadorID.Valid {
					v.TreinadorID = &treinadorID.Int64
				}
				vinculos = append(vinculos, v)
			}
			if papel.Valid {
				last := &vinculos[len(vinculos)-1]
				last.Papeis = append(last.Papeis, papel.String)
			}
		}
		if rows.Err() != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		var academia, personal bool
		err = db.QueryRowContext(r.Context(), `SELECT count(*) FILTER (WHERE tipo='academia') > 0,
			count(*) FILTER (WHERE tipo='personal') > 0 FROM liberacoes_espacos
			WHERE usuario_id=$1 AND academia_id IS NULL AND revogada_em IS NULL`, id).Scan(&academia, &personal)
		if err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		liberacoes := []string{}
		if academia {
			liberacoes = append(liberacoes, "academia")
		}
		if personal {
			liberacoes = append(liberacoes, "personal")
		}
		claims, _ := r.Context().Value(claimsKey{}).(*accessClaims)
		var nome, email string
		if claims != nil {
			nome, email = claims.Nome, claims.Email
		}
		web.JSON(w, 200, struct {
			ID         int64     `json:"id"`
			Nome       string    `json:"nome,omitempty"`
			Email      string    `json:"email,omitempty"`
			Vinculos   []vinculo `json:"vinculos"`
			Liberacoes []string  `json:"liberacoes"`
		}{id, nome, email, vinculos, liberacoes})
	})
	mux.HandleFunc("DELETE /v1/academias/{id}/vinculos/{usuarioId}", func(w http.ResponseWriter, r *http.Request) {
		academia, usuario, ok := Require(w, r, db, "admin")
		if !ok {
			return
		}
		alvo, err := strconv.ParseInt(r.PathValue("usuarioId"), 10, 64)
		if err != nil || alvo <= 0 {
			web.Error(w, 400, "id_invalido", "Usuário inválido.")
			return
		}
		if alvo == usuario {
			web.Error(w, 403, "acesso_negado", "Não é permitido revogar o próprio vínculo.")
			return
		}
		tx, err := db.BeginTx(r.Context(), nil)
		if err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		defer tx.Rollback()
		// Serializa revogações na academia e revalida o administrador sob o bloqueio.
		var locked int64
		err = tx.QueryRowContext(r.Context(), "SELECT id FROM academias WHERE id=$1 FOR UPDATE", academia).Scan(&locked)
		if err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		var autorizado, alvoAtivo, outroAdmin bool
		err = tx.QueryRowContext(r.Context(), `SELECT
			EXISTS (SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p USING (academia_id,usuario_id)
				WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo AND p.papel='admin'),
			EXISTS (SELECT 1 FROM vinculos WHERE academia_id=$1 AND usuario_id=$3 AND ativo),
			EXISTS (SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p USING (academia_id,usuario_id)
				WHERE v.academia_id=$1 AND v.usuario_id<>$3 AND v.ativo AND p.papel='admin')`,
			academia, usuario, alvo).Scan(&autorizado, &alvoAtivo, &outroAdmin)
		if err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		if !autorizado {
			web.Error(w, 403, "acesso_negado", "Acesso negado.")
			return
		}
		if !alvoAtivo {
			web.Error(w, 404, "nao_encontrado", "Vínculo não encontrado.")
			return
		}
		if !outroAdmin {
			web.Error(w, 409, "ultimo_admin", "A academia precisa de um administrador ativo.")
			return
		}
		if _, err = tx.ExecContext(r.Context(), "UPDATE vinculos SET ativo=false WHERE academia_id=$1 AND usuario_id=$2 AND ativo", academia, alvo); err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		if err := tx.Commit(); err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		w.WriteHeader(204)
	})
}
