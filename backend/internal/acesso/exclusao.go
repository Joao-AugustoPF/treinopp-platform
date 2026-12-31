package acesso

import (
	"database/sql"
	"errors"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

type pedidoExclusao struct {
	Estado       string     `json:"estado"`
	Protocolo    int64      `json:"protocolo,omitempty"`
	SolicitadoEm *time.Time `json:"solicitadoEm,omitempty"`
}

func registrarPedidosExclusao(mux *http.ServeMux, db *sql.DB) {
	// O pedido é da identidade, inclusive se o aluno ainda não aceitou um convite.
	operar := func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		id := UserID(r)
		if id == 0 {
			web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
			return
		}
		ctx := r.Context()
		if r.Method == http.MethodPost {
			var entrada struct {
				Acao      string `json:"acao"`
				Protocolo int64  `json:"protocolo"`
			}
			if !web.Decode(w, r, &entrada) {
				return
			}
			var err error
			switch {
			case entrada.Acao == "solicitar" && entrada.Protocolo == 0:
				_, err = db.ExecContext(ctx, "INSERT INTO pedidos_exclusao_conta (usuario_id) VALUES ($1) ON CONFLICT DO NOTHING", id)
			case entrada.Acao == "cancelar" && entrada.Protocolo > 0:
				_, err = db.ExecContext(ctx, `UPDATE pedidos_exclusao_conta SET cancelado_em=now()
					WHERE id=$1 AND usuario_id=$2 AND cancelado_em IS NULL AND concluido_em IS NULL`, entrada.Protocolo, id)
			default:
				web.Error(w, 400, "pedido_invalido", "Confirme a operação.")
				return
			}
			if err != nil {
				web.Error(w, 500, "erro_interno", "Falha ao registrar o pedido.")
				return
			}
		}
		pedido := pedidoExclusao{Estado: "pendente"}
		err := db.QueryRowContext(ctx, `SELECT id, solicitado_em FROM pedidos_exclusao_conta
			WHERE usuario_id=$1 AND cancelado_em IS NULL AND concluido_em IS NULL`, id).
			Scan(&pedido.Protocolo, &pedido.SolicitadoEm)
		if errors.Is(err, sql.ErrNoRows) {
			pedido.Estado = "sem_pedido"
		} else if err != nil {
			web.Error(w, 500, "erro_interno", "Falha ao consultar o pedido.")
			return
		}
		web.JSON(w, 200, pedido)
	}
	mux.HandleFunc("GET /v1/me/exclusao", operar)
	mux.HandleFunc("POST /v1/me/exclusao", operar)
}
