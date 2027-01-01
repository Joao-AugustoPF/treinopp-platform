package social

import (
	"database/sql"
	"net/http"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/arquivos"
	"treinopp/backend/internal/web"
)

// Os dados públicos vêm de uma única consulta, inclusive autoria e curtidas.
const joinsAutor = `
    JOIN vinculos v ON v.academia_id=p.academia_id AND v.usuario_id=p.autor_usuario_id AND v.ativo
    LEFT JOIN perfis_sociais s ON s.academia_id=v.academia_id AND s.usuario_id=v.usuario_id
    LEFT JOIN alunos a ON a.academia_id=v.academia_id AND a.usuario_id=v.usuario_id
    LEFT JOIN treinadores t ON t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id
    JOIN LATERAL (SELECT papel FROM papeis_do_vinculo
      WHERE academia_id=v.academia_id AND usuario_id=v.usuario_id
      ORDER BY CASE papel WHEN 'admin' THEN 0 WHEN 'treinador' THEN 1 WHEN 'recepcao' THEN 2 ELSE 3 END
      LIMIT 1) papel ON true`
const visivel = `(p.autor_usuario_id=$2 OR COALESCE(s.privacidade->>'publicProfile','true')='true')
    AND COALESCE(s.nome,a.nome,t.nome,'')<>'' AND post_visivel(p.academia_id,$2,p.autor_usuario_id,p.id)`
const denunciaAberta = `(EXISTS(SELECT FROM denuncias_sociais d WHERE d.academia_id=p.academia_id AND d.publicacao_id=p.id AND d.revisada_em IS NULL)
    AND EXISTS(SELECT FROM papeis_do_vinculo WHERE academia_id=p.academia_id AND usuario_id=$2 AND papel='admin'))`
const denunciaDeComentario = `(EXISTS(SELECT FROM comentarios_sociais c JOIN denuncias_comentarios d
    ON d.academia_id=c.academia_id AND d.comentario_id=c.id
    WHERE c.academia_id=p.academia_id AND c.publicacao_id=p.id AND d.revisada_em IS NULL
      AND comentario_visivel(c.academia_id,$2,c.usuario_id,c.id))
    AND EXISTS(SELECT FROM papeis_do_vinculo WHERE academia_id=p.academia_id AND usuario_id=$2 AND papel='admin'))`
const colPublicacao = `p.id,p.conteudo,p.midia_id,p.criado_em,p.atualizado_em,p.autor_usuario_id,
    COALESCE(s.nome,a.nome,t.nome,''),s.foto_id,papel.papel,
    (SELECT count(*) FROM curtidas_sociais c WHERE c.academia_id=p.academia_id AND c.publicacao_id=p.id),
    EXISTS(SELECT 1 FROM curtidas_sociais c WHERE c.academia_id=p.academia_id AND c.publicacao_id=p.id AND c.usuario_id=$2),` + denunciaAberta + `,
    (SELECT count(*) FROM comentarios_sociais c WHERE c.academia_id=p.academia_id AND c.publicacao_id=p.id
      AND comentario_visivel(c.academia_id,$2,c.usuario_id,c.id)),` + denunciaDeComentario

type scanner interface{ Scan(...any) error }

func lerPublicacao(row scanner) (publicacao, error) {
	var p publicacao
	err := row.Scan(&p.ID, &p.Conteudo, &p.MidiaID, &p.CriadoEm, &p.AtualizadoEm, &p.Autor.UsuarioID,
		&p.Autor.Nome, &p.Autor.FotoID, &p.Autor.Papel, &p.Curtidas, &p.Curtida, &p.Denunciada, &p.Comentarios, &p.ComentariosDenunciados)
	p.CriadoEm, p.AtualizadoEm = p.CriadoEm.UTC(), p.AtualizadoEm.UTC()
	return p, err
}
func (h handlers) buscarPublicacao(r *http.Request, academia, usuario, id int64) (publicacao, error) {
	return lerPublicacao(h.db.QueryRowContext(r.Context(), `SELECT `+colPublicacao+`
        FROM publicacoes_sociais p `+joinsAutor+`
        WHERE p.academia_id=$1 AND p.id=$3 AND `+visivel, academia, usuario, id))
}
func (h handlers) feed(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	filtro := visivel
	if q := r.URL.Query().Get("denunciadas"); q == "true" {
		if _, _, permitido := acesso.Require(w, r, h.db, "admin"); !permitido {
			return
		}
		filtro += " AND (" + denunciaAberta + " OR " + denunciaDeComentario + ")"
	} else if q != "" && q != "false" {
		web.Error(w, 400, "filtro_invalido", "Filtro de denúncias inválido.")
		return
	}
	var total int64
	err := h.db.QueryRowContext(r.Context(), `SELECT count(*) FROM publicacoes_sociais p `+joinsAutor+
		` WHERE p.academia_id=$1 AND `+filtro, academia, usuario).Scan(&total)
	if falha(w, err) {
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT `+colPublicacao+` FROM publicacoes_sociais p `+joinsAutor+
		` WHERE p.academia_id=$1 AND `+filtro+` ORDER BY p.criado_em DESC,p.id DESC LIMIT $3 OFFSET $4`,
		academia, usuario, size, page*size)
	if falha(w, err) {
		return
	}
	defer rows.Close()
	items := []publicacao{}
	for rows.Next() {
		p, err := lerPublicacao(rows)
		if falha(w, err) {
			return
		}
		items = append(items, p)
	}
	if falha(w, rows.Err()) {
		return
	}
	web.JSON(w, 200, struct {
		Items []publicacao `json:"items"`
		Total int64        `json:"total"`
	}{items, total})
}
func lerEntrada(w http.ResponseWriter, r *http.Request) (publicacaoEntrada, bool) {
	var p publicacaoEntrada
	if !web.Decode(w, r, &p) {
		return p, false
	}
	if !p.valida() {
		web.Error(w, 400, "publicacao_invalida", "Dados da publicação inválidos.")
		return p, false
	}
	p.Conteudo = strings.TrimSpace(p.Conteudo)
	return p, true
}
func (h handlers) publicar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "treinador", "aluno")
	if !ok {
		return
	}
	var entrada struct {
		publicacaoEntrada
		Notificar bool `json:"notificar"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	if !entrada.valida() {
		web.Error(w, 400, "publicacao_invalida", "Dados da publicação inválidos.")
		return
	}
	entrada.Conteudo = strings.TrimSpace(entrada.Conteudo)
	perfil, err := h.lerPerfil(r, academia, usuario)
	if falha(w, err) {
		return
	}
	if !textoValido(perfil.Nome, 160) {
		web.Error(w, http.StatusConflict, "perfil_sem_nome", "Informe seu nome no perfil para publicar.")
		return
	}
	if !validarConteudo(w, r, h.db, academia, usuario, entrada.publicacaoEntrada, entrada.Notificar, perfil.Privacidade.PublicProfile) {
		return
	}
	if entrada.MidiaID != nil && falha(w, arquivos.ValidarMidia(r.Context(), h.db, academia, usuario, *entrada.MidiaID)) {
		return
	}
	var id int64
	err = h.db.QueryRowContext(r.Context(), `INSERT INTO publicacoes_sociais (academia_id,autor_usuario_id,conteudo,midia_id,notificar)
        VALUES ($1,$2,$3,$4,$5) RETURNING id`, academia, usuario, entrada.Conteudo, entrada.MidiaID, entrada.Notificar).Scan(&id)
	if falha(w, err) {
		return
	}
	p, err := h.buscarPublicacao(r, academia, usuario, id)
	if !falha(w, err) {
		web.JSON(w, 201, p)
	}
}

// O bloqueio mantém autorização e janela de edição consistentes com a alteração.
func bloquearPublicacao(tx *sql.Tx, r *http.Request, academia, id, usuario int64, editar bool) error {
	var autorID int64
	var criado time.Time
	if err := tx.QueryRowContext(r.Context(), `SELECT p.autor_usuario_id,p.criado_em FROM publicacoes_sociais p `+joinsAutor+
		` WHERE p.academia_id=$1 AND p.id=$3 AND `+visivel+` FOR UPDATE OF p`, academia, usuario, id).Scan(&autorID, &criado); err != nil {
		return err
	}
	if autorID != usuario {
		var admin bool
		err := tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM papeis_do_vinculo
            WHERE academia_id=$1 AND usuario_id=$2 AND papel='admin')`, academia, usuario).Scan(&admin)
		if err != nil {
			return err
		}
		if !admin {
			return errNegado
		}
	}
	if editar && time.Since(criado) > 5*time.Minute {
		return errConflito
	}
	return nil
}
func (h handlers) editar(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "publicacaoId")
	if !ok {
		return
	}
	entrada, ok := lerEntrada(w, r)
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	if falha(w, bloquearPublicacao(tx, r, academia, id, usuario, true)) {
		return
	}
	var autor int64
	if falha(w, tx.QueryRowContext(r.Context(), "SELECT autor_usuario_id FROM publicacoes_sociais WHERE academia_id=$1 AND id=$2", academia, id).Scan(&autor)) {
		return
	}
	if !validarConteudo(w, r, tx, academia, autor, entrada, false, true) {
		return
	}
	if entrada.MidiaID != nil {
		if falha(w, arquivos.ValidarMidia(r.Context(), tx, academia, autor, *entrada.MidiaID)) {
			return
		}
	}
	_, err = tx.ExecContext(r.Context(), `UPDATE publicacoes_sociais SET conteudo=$3,midia_id=$4,atualizado_em=clock_timestamp()
        WHERE academia_id=$1 AND id=$2`, academia, id, entrada.Conteudo, entrada.MidiaID)
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	p, err := h.buscarPublicacao(r, academia, usuario, id)
	if !falha(w, err) {
		web.JSON(w, 200, p)
	}
}
func (h handlers) excluir(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "publicacaoId")
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	if falha(w, bloquearPublicacao(tx, r, academia, id, usuario, false)) {
		return
	}
	_, err = tx.ExecContext(r.Context(), `DELETE FROM publicacoes_sociais WHERE academia_id=$1 AND id=$2`, academia, id)
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	w.WriteHeader(204)
}
func (h handlers) curtida(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "publicacaoId")
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	var encontrado int64
	err = tx.QueryRowContext(r.Context(), `SELECT p.id FROM publicacoes_sociais p `+joinsAutor+
		` WHERE p.academia_id=$1 AND p.id=$3 AND `+visivel+` FOR UPDATE OF p`, academia, usuario, id).Scan(&encontrado)
	if falha(w, err) {
		return
	}
	if r.Method == "PUT" {
		var result sql.Result
		result, err = tx.ExecContext(r.Context(), `INSERT INTO curtidas_sociais (academia_id,publicacao_id,usuario_id)
            VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, academia, id, usuario)
		if err == nil {
			var novas int64
			novas, err = result.RowsAffected()
			if err == nil && novas > 0 {
				err = avisarAutor(r.Context(), tx, academia, id, usuario, nil)
			}
		}
	} else {
		_, err = tx.ExecContext(r.Context(), `DELETE FROM curtidas_sociais WHERE academia_id=$1 AND publicacao_id=$2 AND usuario_id=$3`, academia, id, usuario)
	}
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	p, err := h.buscarPublicacao(r, academia, usuario, id)
	if !falha(w, err) {
		web.JSON(w, 200, p)
	}
}

func (h handlers) treinadores(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	const origem = ` FROM treinadores t
        JOIN vinculos v ON v.academia_id=t.academia_id AND v.usuario_id=t.usuario_id AND v.ativo
        JOIN papeis_do_vinculo pv ON pv.academia_id=v.academia_id AND pv.usuario_id=v.usuario_id AND pv.papel='treinador'
        LEFT JOIN perfis_sociais s ON s.academia_id=t.academia_id AND s.usuario_id=t.usuario_id
        WHERE t.academia_id=$1 AND t.status='ativo'
        AND contato_social(t.academia_id,$2,t.usuario_id)
        AND (t.usuario_id=$2 OR COALESCE(s.privacidade->>'publicProfile','true')='true')`
	var total int64
	err := h.db.QueryRowContext(r.Context(), `SELECT count(*)`+origem, academia, usuario).Scan(&total)
	if falha(w, err) {
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT t.id,COALESCE(s.nome,t.nome),s.foto_id,
        EXISTS(SELECT 1 FROM seguimentos_sociais f WHERE f.academia_id=t.academia_id AND f.treinador_id=t.id AND f.usuario_id=$2)`+
		origem+` ORDER BY COALESCE(s.nome,t.nome),t.id LIMIT $3 OFFSET $4`, academia, usuario, size, page*size)
	if falha(w, err) {
		return
	}
	defer rows.Close()
	items := []treinador{}
	for rows.Next() {
		var t treinador
		if falha(w, rows.Scan(&t.ID, &t.Nome, &t.FotoID, &t.Seguindo)) {
			return
		}
		items = append(items, t)
	}
	if falha(w, rows.Err()) {
		return
	}
	web.JSON(w, 200, struct {
		Items []treinador `json:"items"`
		Total int64       `json:"total"`
	}{items, total})
}
func (h handlers) seguimento(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "treinadorId")
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	var alvo int64
	err = tx.QueryRowContext(r.Context(), `SELECT t.usuario_id FROM treinadores t
        JOIN vinculos v ON v.academia_id=t.academia_id AND v.usuario_id=t.usuario_id AND v.ativo
        JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id AND p.papel='treinador'
        LEFT JOIN perfis_sociais s ON s.academia_id=t.academia_id AND s.usuario_id=t.usuario_id
        WHERE t.academia_id=$1 AND t.id=$2 AND t.status='ativo'
        AND contato_social(t.academia_id,$3,t.usuario_id)
        AND (t.usuario_id=$3 OR COALESCE(s.privacidade->>'publicProfile','true')='true')
        FOR SHARE OF t`, academia, id, usuario).Scan(&alvo)
	if falha(w, err) {
		return
	}
	if alvo == usuario {
		falha(w, errConflito)
		return
	}
	if r.Method == "PUT" {
		_, err = tx.ExecContext(r.Context(), `INSERT INTO seguimentos_sociais (academia_id,usuario_id,treinador_id)
            VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, academia, usuario, id)
	} else {
		_, err = tx.ExecContext(r.Context(), `DELETE FROM seguimentos_sociais WHERE academia_id=$1 AND usuario_id=$2 AND treinador_id=$3`, academia, usuario, id)
	}
	if falha(w, err) || falha(w, tx.Commit()) {
		return
	}
	w.WriteHeader(204)
}
