package social

import (
	"context"
	"database/sql"
	"net/http"
	"regexp"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type consulta interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

// A legenda do aluno não é um canal para publicidade e convites externos.
var legendaRestrita = regexp.MustCompile(`(?i)(https?://|www[.]|wa[.]me/|t[.]me/|discord[.]gg/|\b(porn[oô]|nudes?|puta|filh[oa] da puta|idiota|retardad[oa]|vagabund[oa])\b)`)

func validarConteudo(w http.ResponseWriter, r *http.Request, db consulta, academia, usuario int64, p publicacaoEntrada, notificar, publico bool) bool {
	var equipe, aluno bool
	err := db.QueryRowContext(r.Context(), `SELECT
    EXISTS(SELECT FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel IN ('admin','treinador')),
    EXISTS(SELECT FROM alunos a JOIN papeis_do_vinculo v USING(academia_id,usuario_id)
    WHERE a.academia_id=$1 AND a.usuario_id=$2 AND a.status='ativo' AND v.papel='aluno')`, academia, usuario).Scan(&equipe, &aluno)
	if falha(w, err) {
		return false
	}
	if equipe {
		return true
	}
	if !aluno || notificar || !publico {
		falha(w, errNegado)
		return false
	}
	if p.MidiaID == nil || utf8.RuneCountInString(p.Conteudo) > 1000 || legendaRestrita.MatchString(p.Conteudo) {
		web.Error(w, 400, "post_aluno_invalido", "Use uma imagem e uma legenda de até 1.000 caracteres, sem links ou ofensas.")
		return false
	}
	var id int64
	return !falha(w, db.QueryRowContext(r.Context(), `SELECT id FROM arquivos_privados
    WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND tipo LIKE 'image/%'`, academia, usuario, *p.MidiaID).Scan(&id))
}

func (h handlers) denunciar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "publicacaoId")
	if !ok {
		return
	}
	// A mesma denúncia não reabre um caso que já foi revisado.
	var autor int64
	err := h.db.QueryRowContext(r.Context(), `INSERT INTO denuncias_sociais(academia_id,publicacao_id,usuario_id)
    SELECT p.academia_id,p.id,$2 FROM publicacoes_sociais p `+joinsAutor+`
    WHERE p.academia_id=$1 AND p.id=$3 AND p.autor_usuario_id<>$2
      AND COALESCE(s.privacidade->>'publicProfile','true')='true'
      AND contato_social(p.academia_id,$2,p.autor_usuario_id)
    ON CONFLICT(academia_id,publicacao_id,usuario_id) DO UPDATE SET criada_em=denuncias_sociais.criada_em
    RETURNING usuario_id`, academia, usuario, id).Scan(&autor)
	if !falha(w, err) {
		w.WriteHeader(204)
	}
}

func (h handlers) revisar(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "publicacaoId")
	if !ok {
		return
	}
	_, err := h.db.ExecContext(r.Context(), `UPDATE denuncias_sociais SET revisada_em=clock_timestamp()
    WHERE academia_id=$1 AND publicacao_id=$2 AND revisada_em IS NULL`, academia, id)
	if !falha(w, err) {
		w.WriteHeader(204)
	}
}

func (h handlers) bloquear(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	alvo, ok := idRota(w, r, "usuarioId")
	if !ok {
		return
	}
	if alvo == usuario {
		falha(w, errConflito)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	var encontrado int64
	err = tx.QueryRowContext(r.Context(), `INSERT INTO bloqueios_sociais(academia_id,usuario_id,bloqueado_id)
    SELECT v.academia_id,$2,v.usuario_id FROM vinculos v
    LEFT JOIN perfis_sociais s USING(academia_id,usuario_id)
    WHERE v.academia_id=$1 AND v.usuario_id=$3 AND v.ativo AND COALESCE(s.privacidade->>'publicProfile','true')='true'
      AND (EXISTS(SELECT FROM publicacoes_sociais WHERE academia_id=$1 AND autor_usuario_id=$3)
      OR EXISTS(SELECT FROM treinadores WHERE academia_id=$1 AND usuario_id=$3 AND status='ativo'))
    ON CONFLICT(academia_id,usuario_id,bloqueado_id) DO UPDATE SET criado_em=bloqueios_sociais.criado_em
    RETURNING bloqueado_id`, academia, usuario, alvo).Scan(&encontrado)
	if falha(w, err) {
		return
	}
	_, err = tx.ExecContext(r.Context(), `DELETE FROM seguimentos_sociais f USING treinadores t
    WHERE f.academia_id=$1 AND t.academia_id=f.academia_id AND t.id=f.treinador_id
    AND ((f.usuario_id=$2 AND t.usuario_id=$3) OR (f.usuario_id=$3 AND t.usuario_id=$2))`, academia, usuario, alvo)
	if !falha(w, err) && !falha(w, tx.Commit()) {
		w.WriteHeader(204)
	}
}

func (h handlers) desbloquear(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	alvo, ok := idRota(w, r, "usuarioId")
	if !ok {
		return
	}
	_, err := h.db.ExecContext(r.Context(), `DELETE FROM bloqueios_sociais WHERE academia_id=$1 AND usuario_id=$2 AND bloqueado_id=$3`, academia, usuario, alvo)
	if !falha(w, err) {
		w.WriteHeader(204)
	}
}

func (h handlers) bloqueios(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	var total int64
	if falha(w, h.db.QueryRowContext(r.Context(), "SELECT count(*) FROM bloqueios_sociais WHERE academia_id=$1 AND usuario_id=$2", academia, usuario).Scan(&total)) {
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT b.bloqueado_id,
    CASE WHEN v.ativo AND COALESCE(s.privacidade->>'publicProfile','true')='true'
      THEN COALESCE(s.nome,a.nome,t.nome,'Perfil') ELSE 'Perfil privado' END
    FROM bloqueios_sociais b
    JOIN vinculos v ON v.academia_id=b.academia_id AND v.usuario_id=b.bloqueado_id
    LEFT JOIN perfis_sociais s ON s.academia_id=v.academia_id AND s.usuario_id=v.usuario_id
    LEFT JOIN alunos a ON a.academia_id=v.academia_id AND a.usuario_id=v.usuario_id
    LEFT JOIN treinadores t ON t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id
    WHERE b.academia_id=$1 AND b.usuario_id=$2 ORDER BY b.criado_em DESC,b.bloqueado_id LIMIT $3 OFFSET $4`, academia, usuario, size, page*size)
	if falha(w, err) {
		return
	}
	defer rows.Close()
	type bloqueio struct {
		UsuarioID int64  `json:"usuarioId"`
		Nome      string `json:"nome"`
	}
	items := []bloqueio{}
	for rows.Next() {
		var item bloqueio
		if falha(w, rows.Scan(&item.UsuarioID, &item.Nome)) {
			return
		}
		items = append(items, item)
	}
	if !falha(w, rows.Err()) {
		web.JSON(w, 200, struct {
			Items []bloqueio `json:"items"`
			Total int64      `json:"total"`
		}{items, total})
	}
}
