package central

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type api struct{ db *sql.DB }

func Register(mux *http.ServeMux, db *sql.DB) {
	a := api{db}
	const base = "/v1/academias/{id}/central/"
	mux.HandleFunc("GET "+base+"alunos", a.alunos)
	mux.HandleFunc("GET "+base+"auditoria", a.auditoria)
	mux.HandleFunc("GET "+base+"relatorios", a.relatorios)
	mux.HandleFunc("GET "+base+"redes", a.redes)
	mux.HandleFunc("POST "+base+"redes", a.salvar)
	mux.HandleFunc("PUT "+base+"redes/{redeId}", a.salvar)
	mux.HandleFunc("DELETE "+base+"redes/{redeId}", a.excluir)
}

func falha(w http.ResponseWriter) {
	web.Error(w, 500, "erro_interno", "Não foi possível consultar a central.")
}
func invalido(w http.ResponseWriter) {
	web.Error(w, 400, "dados_invalidos", "Verifique os campos informados.")
}
func ausente(w http.ResponseWriter) {
	web.Error(w, 404, "rede_indisponivel", "Rede indisponível. Verifique seu acesso às unidades.")
}

func mesValido(valores []string) bool {
	if len(valores) != 1 || len(valores[0]) != 7 {
		return false
	}
	mes, err := time.Parse("2006-01", valores[0])
	return err == nil && mes.Year() >= 1900 && mes.Year() <= 9998
}

func (a api) auditoria(w http.ResponseWriter, r *http.Request) {
	unidade, _, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	if !mesValido(q["mes"]) {
		invalido(w)
		return
	}
	autor, ok := web.OptionalID(w, r, "autorId")
	if !ok {
		return
	}
	var saida json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `WITH eventos AS (
 SELECT e.* FROM auditoria_equipe e JOIN academias g ON g.id=e.academia_id
 WHERE e.academia_id=$1 AND ($3::bigint=0 OR e.usuario_id=$3)
 AND e.registrada_em>=($2::date::timestamp AT TIME ZONE g.fuso)
 AND e.registrada_em<(($2::date+interval '1 month') AT TIME ZONE g.fuso)
 ), pagina AS (
 SELECT * FROM eventos ORDER BY registrada_em DESC,id DESC LIMIT $4 OFFSET $5
 )
 SELECT jsonb_build_object('total',(SELECT count(*) FROM eventos),'items',coalesce(
 jsonb_agg(jsonb_build_object('id',e.id,'autorId',e.usuario_id,'autor',s.nome,'papel',e.papel,
 'metodo',e.metodo,'rota',e.rota,'recursoId',e.recurso_id,'registradaEm',e.registrada_em)
 ORDER BY e.registrada_em DESC,e.id DESC),'[]'::jsonb))
 FROM pagina e LEFT JOIN perfis_sociais s USING(academia_id,usuario_id)`,
		unidade, q.Get("mes")+"-01", autor, size, page*size).Scan(&saida)
	if err != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, saida)
}
