package avisos

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type api struct{ db *sql.DB }
type entrada struct {
	Titulo   string `json:"titulo"`
	Mensagem string `json:"mensagem"`
	Tipo     string `json:"tipo"`
}
type aviso struct {
	PublicacaoID *int64    `json:"publicacaoId,omitempty"`
	ID           int64     `json:"id"`
	Tipo         string    `json:"tipo"`
	Titulo       string    `json:"titulo"`
	Mensagem     string    `json:"mensagem"`
	Lida         bool      `json:"lida"`
	CriadoEm     time.Time `json:"criadoEm"`
}
type comunicado struct {
	ID int64 `json:"id"`
	entrada
	CriadoEm    time.Time  `json:"criadoEm"`
	CanceladoEm *time.Time `json:"canceladoEm"`
}

func tipoValido(s string) bool {
	return s == "info" || s == "warning" || s == "success" || s == "error"
}
func textoValido(s string, limite int) bool {
	return utf8.ValidString(s) && !strings.ContainsRune(s, 0) && strings.TrimSpace(s) != "" && utf8.RuneCountInString(s) <= limite
}
func Register(m *http.ServeMux, db *sql.DB) {
	a := api{db}
	p := "/v1/academias/{id}"
	m.HandleFunc("GET "+p+"/notificacoes", a.listar)
	m.HandleFunc("POST "+p+"/notificacoes", a.criar)
	for _, caminho := range []string{p + "/notificacoes", p + "/notificacoes/{notificacaoId}"} {
		m.HandleFunc("PUT "+caminho, a.alterar)
		m.HandleFunc("DELETE "+caminho, a.alterar)
	}
	m.HandleFunc("PUT "+p+"/dispositivos", a.dispositivo)
	m.HandleFunc("DELETE "+p+"/dispositivos", a.dispositivo)
	m.HandleFunc("GET "+p+"/comunicados", a.historico)
	m.HandleFunc("DELETE "+p+"/comunicados/{notificacaoId}", a.cancelar)
}
func falha(w http.ResponseWriter) { web.Error(w, 500, "erro_interno", "Erro interno.") }
func idAviso(w http.ResponseWriter, r *http.Request) (int64, bool) {
	s := r.PathValue("notificacaoId")
	if s == "" {
		return 0, true
	}
	id, err := strconv.ParseInt(s, 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, 400, "id_invalido", "Identificador inválido.")
		return 0, false
	}
	return id, true
}
func (a api) listar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, a.db)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	q, tipo := r.URL.Query().Get("q"), r.URL.Query().Get("tipo")
	if len([]rune(q)) > 160 || strings.ContainsRune(q, 0) || (tipo != "" && !tipoValido(tipo)) {
		web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
		return
	}
	var lida *bool
	if valor, presente := r.URL.Query()["lida"]; presente {
		if len(valor) != 1 || (valor[0] != "true" && valor[0] != "false") {
			web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
			return
		}
		marcada := valor[0] == "true"
		lida = &marcada
	}
	const filtro = ` FROM avisos a LEFT JOIN interacoes_avisos i USING (academia_id,usuario_id,origem,referencia) WHERE academia_id=$1 AND usuario_id=$2 AND limpo_em IS NULL
        AND ($5::boolean IS NULL OR (lido_em IS NOT NULL)=$5)
        AND ($3='' OR strpos(lower(a.titulo||' '||COALESCE(i.descricao,a.mensagem)),lower($3))>0) AND ($4='' OR tipo=$4)
        AND (origem='manual' OR i.publicacao_id IS NOT NULL OR EXISTS(SELECT 1 FROM eventos_avisos e
          WHERE (e.academia_id,e.usuario_id,e.origem,e.referencia)=(a.academia_id,a.usuario_id,a.origem,a.referencia)))`
	tx, err := a.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		falha(w)
		return
	}
	defer tx.Rollback()
	const resumo = `SELECT count(*),count(*) FILTER (WHERE lido_em IS NULL),
        count(*) FILTER (WHERE tipo='info'),count(*) FILTER (WHERE tipo='success'),
        count(*) FILTER (WHERE tipo='warning'),count(*) FILTER (WHERE tipo='error')`
	var total, naoLidas, info, sucesso, alerta, erro int64
	if err := tx.QueryRowContext(r.Context(), resumo+filtro, academia, usuario, q, tipo, lida).
		Scan(&total, &naoLidas, &info, &sucesso, &alerta, &erro); err != nil {
		falha(w)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT id,tipo,a.titulo,COALESCE(i.descricao,a.mensagem),lido_em IS NOT NULL,criado_em,i.publicacao_id`+filtro+
		" ORDER BY criado_em DESC,id DESC LIMIT $6 OFFSET $7", academia, usuario, q, tipo, lida, size, page*size)
	if err != nil {
		falha(w)
		return
	}
	defer rows.Close()
	items := []aviso{}
	for rows.Next() {
		var v aviso
		if rows.Scan(&v.ID, &v.Tipo, &v.Titulo, &v.Mensagem, &v.Lida, &v.CriadoEm, &v.PublicacaoID) != nil {
			falha(w)
			return
		}
		items = append(items, v)
	}
	if rows.Err() != nil || tx.Commit() != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, map[string]any{
		"items": items, "total": total, "naoLidas": naoLidas,
		"porTipo": map[string]int64{"info": info, "success": sucesso, "warning": alerta, "error": erro},
	})
}
func (a api) alterar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, a.db)
	if !ok {
		return
	}
	id, ok := idAviso(w, r)
	if !ok {
		return
	}
	campo := "lido_em"
	if r.Method == "DELETE" {
		campo = "limpo_em"
	}
	result, err := a.db.ExecContext(r.Context(), "UPDATE avisos SET "+campo+"=COALESCE("+campo+",clock_timestamp()) WHERE academia_id=$1 AND usuario_id=$2 AND ($3::bigint=0 OR id=$3)", academia, usuario, id)
	if err != nil {
		falha(w)
		return
	}
	n, err := result.RowsAffected()
	if err != nil {
		falha(w)
		return
	}
	if id != 0 && n == 0 {
		web.Error(w, 404, "nao_encontrado", "Aviso não encontrado.")
		return
	}
	w.WriteHeader(204)
}
func (a api) dispositivo(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, a.db)
	if !ok {
		return
	}
	var body struct {
		Token string `json:"token"`
	}
	if !web.Decode(w, r, &body) {
		return
	}
	if !tokenValido(body.Token) {
		web.Error(w, 400, "token_invalido", "Dispositivo inválido.")
		return
	}
	var err error
	if r.Method == "PUT" {
		_, err = a.db.ExecContext(r.Context(), `INSERT INTO dispositivos_avisos(token,academia_id,usuario_id) VALUES($1,$2,$3)
            ON CONFLICT(token) DO UPDATE SET academia_id=excluded.academia_id,usuario_id=excluded.usuario_id,
            geracao=dispositivos_avisos.geracao+1,ativo=true,cadastrado_em=clock_timestamp()
            WHERE dispositivos_avisos.academia_id<>excluded.academia_id OR dispositivos_avisos.usuario_id<>excluded.usuario_id OR NOT dispositivos_avisos.ativo`, body.Token, academia, usuario)
	} else {
		_, err = a.db.ExecContext(r.Context(), `UPDATE dispositivos_avisos SET ativo=false,geracao=geracao+1
            WHERE token=$1 AND academia_id=$2 AND usuario_id=$3 AND ativo`, body.Token, academia, usuario)
	}
	if err != nil {
		falha(w)
		return
	}
	w.WriteHeader(204)
}
func tokenValido(s string) bool {
	return len(s) <= 256 && (strings.HasPrefix(s, "ExpoPushToken[") || strings.HasPrefix(s, "ExponentPushToken[")) &&
		strings.HasSuffix(s, "]") && strings.Count(s, "[") == 1 && !strings.ContainsAny(s, " \t\r\n") && strings.IndexByte(s, '[') < len(s)-2
}
func (a api) criar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, a.db, "admin", "recepcao")
	if !ok {
		return
	}
	chave := r.Header.Get("Idempotency-Key")
	var e entrada
	if !web.Decode(w, r, &e) {
		return
	}
	if !textoValido(chave, 128) || !textoValido(e.Titulo, 160) || !textoValido(e.Mensagem, 4000) || !tipoValido(e.Tipo) {
		web.Error(w, 400, "dados_invalidos", "Dados ou chave de repetição inválidos.")
		return
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		falha(w)
		return
	}
	defer tx.Rollback()
	var id int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO comunicados(academia_id,autor_id,chave,titulo,mensagem,tipo)
        VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(academia_id,autor_id,chave) DO NOTHING RETURNING id`,
		academia, usuario, chave, e.Titulo, e.Mensagem, e.Tipo).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		var igual bool
		err = tx.QueryRowContext(r.Context(), `SELECT id,titulo=$4 AND mensagem=$5 AND tipo=$6 FROM comunicados
            WHERE academia_id=$1 AND autor_id=$2 AND chave=$3`, academia, usuario, chave, e.Titulo, e.Mensagem, e.Tipo).Scan(&id, &igual)
		if err == nil && !igual {
			web.Error(w, 409, "chave_em_conflito", "Chave usada com dados diferentes.")
			return
		}
	} else if err == nil {
		_, err = tx.ExecContext(r.Context(), `INSERT INTO avisos(academia_id,usuario_id,origem,referencia,comunicado_id,titulo,mensagem,tipo)
            SELECT $1,usuario_id,'manual',$2,$2,$3,$4,$5 FROM vinculos WHERE academia_id=$1 AND ativo`, academia, id, e.Titulo, e.Mensagem, e.Tipo)
	}
	if err != nil || tx.Commit() != nil {
		falha(w)
		return
	}
	web.JSON(w, 201, map[string]int64{"id": id})
}
func (a api) historico(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	var total int64
	if a.db.QueryRowContext(r.Context(), "SELECT count(*) FROM comunicados WHERE academia_id=$1", academia).Scan(&total) != nil {
		falha(w)
		return
	}
	rows, err := a.db.QueryContext(r.Context(), `SELECT id,titulo,mensagem,tipo,criado_em,cancelado_em FROM comunicados
        WHERE academia_id=$1 ORDER BY criado_em DESC,id DESC LIMIT $2 OFFSET $3`, academia, size, page*size)
	if err != nil {
		falha(w)
		return
	}
	defer rows.Close()
	items := []comunicado{}
	for rows.Next() {
		var c comunicado
		if rows.Scan(&c.ID, &c.Titulo, &c.Mensagem, &c.Tipo, &c.CriadoEm, &c.CanceladoEm) != nil {
			falha(w)
			return
		}
		items = append(items, c)
	}
	if rows.Err() != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items, "total": total})
}
func (a api) cancelar(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	id, ok := idAviso(w, r)
	if !ok {
		return
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		falha(w)
		return
	}
	defer tx.Rollback()
	result, err := tx.ExecContext(r.Context(), `UPDATE comunicados SET cancelado_em=COALESCE(cancelado_em,clock_timestamp()) WHERE academia_id=$1 AND id=$2`, academia, id)
	if err != nil {
		falha(w)
		return
	}
	n, err := result.RowsAffected()
	if err != nil {
		falha(w)
		return
	}
	if n == 0 {
		web.Error(w, 404, "nao_encontrado", "Comunicado não encontrado.")
		return
	}
	_, err = tx.ExecContext(r.Context(), `UPDATE avisos SET limpo_em=COALESCE(limpo_em,clock_timestamp()) WHERE academia_id=$1 AND comunicado_id=$2`, academia, id)
	if err != nil || tx.Commit() != nil {
		falha(w)
		return
	}
	w.WriteHeader(204)
}
