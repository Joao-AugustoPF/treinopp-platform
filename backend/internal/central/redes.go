package central

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgconn"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

// Uma rede é uma seleção particular do gestor. Pertencer à rede não dá acesso.
const administradas = `SELECT g.id,g.nome FROM academias g
 JOIN vinculos v ON v.academia_id=g.id AND v.usuario_id=$2 AND v.ativo
 JOIN papeis_do_vinculo p ON p.academia_id=g.id AND p.usuario_id=$2 AND p.papel='admin'
 WHERE g.tipo='academia'`

func (a api) redes(w http.ResponseWriter, r *http.Request) {
	base, autor, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	var dados json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `WITH permitidas AS (`+administradas+`),
 grupos AS (SELECT g.id,g.nome,
 CASE WHEN count(*)=count(p.id) THEN jsonb_agg(p.id ORDER BY p.id) ELSE '[]'::jsonb END unidades
 FROM redes_gestao g JOIN unidades_rede u ON u.rede_id=g.id
 LEFT JOIN permitidas p ON p.id=u.academia_id
 WHERE g.academia_id=$1 AND g.gestor_id=$2 GROUP BY g.id)
 SELECT jsonb_build_object('unidades',(SELECT jsonb_agg(p ORDER BY nome,id) FROM permitidas p),
 'redes',(SELECT coalesce(jsonb_agg(g ORDER BY nome,id),'[]'::jsonb) FROM grupos g))
 WHERE EXISTS(SELECT 1 FROM permitidas WHERE id=$1)`, base, autor).Scan(&dados)
	if errors.Is(err, sql.ErrNoRows) {
		ausente(w)
		return
	}
	if err != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, dados)
}

type entradaRede struct {
	Nome     string  `json:"nome"`
	Unidades []int64 `json:"unidades"`
}

func (e entradaRede) valida(base int64) bool {
	if e.Nome == "" || strings.ContainsRune(e.Nome, 0) || utf8.RuneCountInString(e.Nome) > 80 || len(e.Unidades) < 2 || len(e.Unidades) > 100 {
		return false
	}
	vistas := map[int64]bool{}
	for _, id := range e.Unidades {
		if id <= 0 || vistas[id] {
			return false
		}
		vistas[id] = true
	}
	return vistas[base]
}

func (a api) salvar(w http.ResponseWriter, r *http.Request) {
	base, autor, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	var entrada entradaRede
	if !web.Decode(w, r, &entrada) {
		return
	}
	entrada.Nome = strings.TrimSpace(entrada.Nome)
	if !entrada.valida(base) {
		invalido(w)
		return
	}
	var id int64
	var err error
	if r.Method == http.MethodPut {
		id, err = strconv.ParseInt(r.PathValue("redeId"), 10, 64)
		if err != nil || id < 1 {
			invalido(w)
			return
		}
	}
	ctx := r.Context()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		falha(w)
		return
	}
	defer tx.Rollback()
	unidades, err := json.Marshal(entrada.Unidades)
	if err != nil {
		falha(w)
		return
	}
	var permitidas int
	err = tx.QueryRowContext(ctx, `SELECT count(*) FROM (`+administradas+`
 AND g.id IN (SELECT jsonb_array_elements_text($1::jsonb)::bigint)
 ORDER BY g.id FOR SHARE OF v,p) q`, string(unidades), autor).Scan(&permitidas)
	if err != nil {
		falha(w)
		return
	}
	if permitidas != len(entrada.Unidades) {
		ausente(w)
		return
	}
	status := http.StatusOK
	if id == 0 {
		status = http.StatusCreated
		err = tx.QueryRowContext(ctx, `INSERT INTO redes_gestao (academia_id,gestor_id,nome) VALUES($1,$2,$3) RETURNING id`, base, autor, entrada.Nome).Scan(&id)
	} else {
		err = tx.QueryRowContext(ctx, `UPDATE redes_gestao SET nome=$3 WHERE academia_id=$1 AND gestor_id=$2 AND id=$4 RETURNING id`, base, autor, entrada.Nome, id).Scan(&id)
		if err == nil {
			_, err = tx.ExecContext(ctx, "DELETE FROM unidades_rede WHERE rede_id=$1", id)
		}
	}
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		web.Error(w, 409, "nome_em_uso", "Você já tem uma rede com esse nome.")
		return
	}
	if errors.Is(err, sql.ErrNoRows) {
		ausente(w)
		return
	}
	if err != nil {
		falha(w)
		return
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO unidades_rede(rede_id,academia_id)
 SELECT $1,jsonb_array_elements_text($2::jsonb)::bigint`, id, string(unidades))
	if err != nil || tx.Commit() != nil {
		falha(w)
		return
	}
	web.JSON(w, status, map[string]int64{"id": id})
}

func (a api) excluir(w http.ResponseWriter, r *http.Request) {
	base, autor, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	id, err := strconv.ParseInt(r.PathValue("redeId"), 10, 64)
	if err != nil || id < 1 {
		invalido(w)
		return
	}
	err = a.db.QueryRowContext(r.Context(), `DELETE FROM redes_gestao WHERE academia_id=$1 AND gestor_id=$2 AND id=$3 RETURNING id`, base, autor, id).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		ausente(w)
		return
	}
	if err != nil {
		falha(w)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
