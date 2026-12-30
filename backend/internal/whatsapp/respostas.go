package whatsapp

import (
	"context"
	"database/sql"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/web"
)

var atalhoResposta = regexp.MustCompile(`^/?[A-Za-z0-9_-]{1,40}$`)

type respostaRapida struct {
	ID       int64   `json:"id"`
	Titulo   string  `json:"titulo"`
	Atalho   *string `json:"atalho"`
	Conteudo string  `json:"conteudo"`
}

type entradaResposta struct {
	Titulo   string  `json:"titulo"`
	Atalho   *string `json:"atalho"`
	Conteudo string  `json:"conteudo"`
}

func textoRespostaValido(s string, limite int) bool {
	if !utf8.ValidString(s) || strings.TrimSpace(s) == "" || utf8.RuneCountInString(s) > limite {
		return false
	}
	for _, c := range s {
		if (unicode.IsControl(c) && c != '\n' && c != '\t') || unicode.Is(unicode.Cf, c) {
			return false
		}
	}
	return true
}

func (e *entradaResposta) validar() bool {
	e.Titulo = strings.TrimSpace(e.Titulo)
	return textoRespostaValido(e.Titulo, 100) && !strings.ContainsAny(e.Titulo, "\n\t") &&
		(e.Atalho == nil || atalhoResposta.MatchString(*e.Atalho)) && textoRespostaValido(e.Conteudo, 4096)
}

func equipeRespostas(ctx context.Context, db *sql.DB, academia, usuario int64) error {
	var equipe bool
	err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_equipe WHERE academia_id=$1 AND usuario_id=$2)`, academia, usuario).Scan(&equipe)
	if err != nil {
		return err
	}
	if !equipe {
		return errAcesso
	}
	return nil
}

func lerResposta(row *sql.Row) (respostaRapida, error) {
	var v respostaRapida
	err := row.Scan(&v.ID, &v.Titulo, &v.Atalho, &v.Conteudo)
	return v, err
}

// RegistrarRespostas mantém as respostas no espaço e oferece sugestões para revisão humana.
func RegistrarRespostas(mux *http.ServeMux, db *sql.DB, inteligencia *ia.Servico) {
	const base = "/v1/academias/{id}/whatsapp/respostas-rapidas"
	autorizar := func(w http.ResponseWriter, r *http.Request, admin bool) (int64, bool) {
		papeis := []string{"admin", "recepcao", "treinador"}
		if admin {
			papeis = []string{"admin"}
		}
		a, u, ok := acesso.Require(w, r, db, papeis...)
		if !ok {
			return 0, false
		}
		if err := equipeRespostas(r.Context(), db, a, u); err != nil {
			responder(w, err)
			return 0, false
		}
		return a, true
	}
	mux.HandleFunc("GET "+base, func(w http.ResponseWriter, r *http.Request) {
		a, ok := autorizar(w, r, false)
		if !ok {
			return
		}
		rows, err := db.QueryContext(r.Context(), `SELECT id,titulo,atalho,conteudo FROM wa_respostas_rapidas WHERE academia_id=$1 ORDER BY lower(titulo),id`, a)
		if err != nil {
			responder(w, err)
			return
		}
		defer rows.Close()
		lista := []respostaRapida{}
		for rows.Next() {
			var v respostaRapida
			if err = rows.Scan(&v.ID, &v.Titulo, &v.Atalho, &v.Conteudo); err != nil {
				responder(w, err)
				return
			}
			lista = append(lista, v)
		}
		if err = rows.Err(); err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, lista)
	})
	for _, metodo := range []string{"POST", "PUT"} {
		caminho := base
		if metodo == "PUT" {
			caminho += "/{respostaId}"
		}
		mux.HandleFunc(metodo+" "+caminho, func(w http.ResponseWriter, r *http.Request) {
			a, ok := autorizar(w, r, true)
			if !ok {
				return
			}
			var id int64
			if metodo == "PUT" {
				var err error
				id, err = strconv.ParseInt(r.PathValue("respostaId"), 10, 64)
				if err != nil || id < 1 {
					responder(w, errDados)
					return
				}
			}
			var e entradaResposta
			if !web.Decode(w, r, &e) {
				return
			}
			if !e.validar() {
				responder(w, errDados)
				return
			}
			var v respostaRapida
			var err error
			if metodo == "POST" {
				v, err = lerResposta(db.QueryRowContext(r.Context(), `INSERT INTO wa_respostas_rapidas(academia_id,titulo,atalho,conteudo)
                    VALUES ($1,$2,$3,$4) RETURNING id,titulo,atalho,conteudo`, a, e.Titulo, e.Atalho, e.Conteudo))
			} else {
				v, err = lerResposta(db.QueryRowContext(r.Context(), `UPDATE wa_respostas_rapidas SET titulo=$3,atalho=$4,conteudo=$5
                    WHERE academia_id=$1 AND id=$2 RETURNING id,titulo,atalho,conteudo`, a, id, e.Titulo, e.Atalho, e.Conteudo))
			}
			if err != nil {
				responder(w, erroBanco(err))
				return
			}
			status := 200
			if metodo == "POST" {
				status = 201
			}
			web.JSON(w, status, v)
		})
	}
	mux.HandleFunc("DELETE "+base+"/{respostaId}", func(w http.ResponseWriter, r *http.Request) {
		a, ok := autorizar(w, r, true)
		if !ok {
			return
		}
		id, err := strconv.ParseInt(r.PathValue("respostaId"), 10, 64)
		if err != nil || id < 1 || r.ContentLength != 0 {
			responder(w, errDados)
			return
		}
		res, err := db.ExecContext(r.Context(), `DELETE FROM wa_respostas_rapidas WHERE academia_id=$1 AND id=$2`, a, id)
		if err != nil {
			responder(w, err)
			return
		}
		n, err := res.RowsAffected()
		if err != nil || n == 0 {
			if err == nil {
				err = sql.ErrNoRows
			}
			responder(w, err)
			return
		}
		w.WriteHeader(204)
	})
	registrarSugestaoResposta(mux, db, inteligencia)
}
