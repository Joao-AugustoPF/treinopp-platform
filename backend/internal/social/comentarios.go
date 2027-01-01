package social

import (
	"context"
	"database/sql"
	"net/http"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type comentario struct {
	ID         int64     `json:"id"`
	Conteudo   string    `json:"conteudo"`
	CriadoEm   time.Time `json:"criadoEm"`
	Autor      autor     `json:"autor"`
	Denunciado bool      `json:"denunciado,omitempty"`
}

func (h handlers) detalhe(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "publicacaoId")
	if !ok {
		return
	}
	p, err := h.buscarPublicacao(r, academia, usuario, id)
	if !falha(w, err) {
		web.JSON(w, 200, p)
	}
}

// O aviso acompanha a mesma transação da reação. Repetir a ação não altera a leitura.
func avisarAutor(ctx context.Context, tx *sql.Tx, academia, post, ator int64, comentarioID *int64) error {
	_, err := tx.ExecContext(ctx, `INSERT INTO avisos(academia_id,usuario_id,origem,referencia,titulo,mensagem,tipo)
    SELECT academia_id,usuario_id,origem,referencia,titulo,'Confira sua publicação na comunidade.','info'
    FROM interacoes_avisos WHERE academia_id=$1 AND publicacao_id=$2 AND ator_id=$3
      AND (($4::bigint IS NULL AND origem LIKE 'curtida:%') OR (origem='comentario' AND referencia=$4))
    ON CONFLICT (academia_id,usuario_id,origem,referencia) DO NOTHING`, academia, post, ator, comentarioID)
	return err
}

type conversa struct {
	academia, leitor, post, dono int64
	admin                        bool
}

func (h handlers) conversa(w http.ResponseWriter, r *http.Request) (conversa, bool) {
	a, u, ok := acesso.Require(w, r, h.db)
	if !ok {
		return conversa{}, false
	}
	id, ok := idRota(w, r, "publicacaoId")
	return conversa{academia: a, leitor: u, post: id}, ok
}

func (c *conversa) verificar(ctx context.Context, tx *sql.Tx, escrita bool) error {
	q := `SELECT p.autor_usuario_id,EXISTS(SELECT FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel='admin')
    FROM publicacoes_sociais p ` + joinsAutor + ` WHERE p.academia_id=$1 AND p.id=$3 AND ` + visivel
	if escrita {
		q += " FOR UPDATE OF p"
	}
	return tx.QueryRowContext(ctx, q, c.academia, c.leitor, c.post).Scan(&c.dono, &c.admin)
}

const origemComentarios = ` FROM comentarios_sociais c WHERE c.academia_id=$1 AND c.publicacao_id=$3
    AND comentario_visivel(c.academia_id,$2,c.usuario_id,c.id)`

const lerComentarios = `SELECT c.id,c.conteudo,c.criado_em,c.usuario_id,COALESCE(s.nome,a.nome,t.nome,'Membro'),s.foto_id,papel.papel,
    ($4::boolean AND EXISTS(SELECT FROM denuncias_comentarios d WHERE d.academia_id=c.academia_id AND d.comentario_id=c.id AND d.revisada_em IS NULL)) AS denunciado
    FROM comentarios_sociais c
    LEFT JOIN perfis_sociais s USING(academia_id,usuario_id)
    LEFT JOIN alunos a USING(academia_id,usuario_id)
    LEFT JOIN treinadores t USING(academia_id,usuario_id)
    JOIN LATERAL (SELECT papel FROM papeis_do_vinculo WHERE academia_id=c.academia_id AND usuario_id=c.usuario_id
      ORDER BY CASE papel WHEN 'admin' THEN 0 WHEN 'treinador' THEN 1 WHEN 'recepcao' THEN 2 ELSE 3 END LIMIT 1) papel ON true
    WHERE c.academia_id=$1 AND c.publicacao_id=$3 AND comentario_visivel(c.academia_id,$2,c.usuario_id,c.id)`

func lerComentario(row scanner) (comentario, error) {
	var v comentario
	err := row.Scan(&v.ID, &v.Conteudo, &v.CriadoEm, &v.Autor.UsuarioID, &v.Autor.Nome, &v.Autor.FotoID, &v.Autor.Papel, &v.Denunciado)
	v.CriadoEm = v.CriadoEm.UTC()
	return v, err
}

func (h handlers) comentarios(w http.ResponseWriter, r *http.Request) {
	c, ok := h.conversa(w, r)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	tx, err := h.db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true, Isolation: sql.LevelRepeatableRead})
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	if falha(w, c.verificar(ctx, tx, false)) {
		return
	}
	var total int64
	if falha(w, tx.QueryRowContext(ctx, "SELECT count(*)"+origemComentarios, c.academia, c.leitor, c.post).Scan(&total)) {
		return
	}
	rows, err := tx.QueryContext(ctx, lerComentarios+" ORDER BY denunciado DESC,c.id DESC LIMIT $5 OFFSET $6", c.academia, c.leitor, c.post, c.admin, size, page*size)
	if falha(w, err) {
		return
	}
	defer rows.Close()
	items := []comentario{}
	for rows.Next() {
		item, err := lerComentario(rows)
		if falha(w, err) {
			return
		}
		items = append(items, item)
	}
	if !falha(w, rows.Err()) && !falha(w, tx.Commit()) {
		web.JSON(w, 200, map[string]any{"items": items, "total": total})
	}
}

func (h handlers) comentar(w http.ResponseWriter, r *http.Request) {
	c, ok := h.conversa(w, r)
	if !ok {
		return
	}
	var body struct {
		Conteudo string `json:"conteudo"`
	}
	if !web.Decode(w, r, &body) {
		return
	}
	texto, chave := strings.TrimSpace(body.Conteudo), r.Header.Get("Idempotency-Key")
	if !textoValido(texto, 500) || !textoValido(chave, 128) || legendaRestrita.MatchString(texto) {
		web.Error(w, 400, "comentario_invalido", "Escreva até 500 caracteres, sem links ou ofensas.")
		return
	}
	ctx := r.Context()
	tx, err := h.db.BeginTx(ctx, nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	if falha(w, c.verificar(ctx, tx, true)) {
		return
	}
	item, err := c.inserir(ctx, tx, texto, chave)
	if !falha(w, err) && !falha(w, tx.Commit()) {
		web.JSON(w, 201, item)
	}
}

func (c conversa) inserir(ctx context.Context, tx *sql.Tx, texto, chave string) (comentario, error) {
	var permitido bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT FROM papeis_do_vinculo v
        LEFT JOIN perfis_sociais s USING(academia_id,usuario_id)
        LEFT JOIN alunos a USING(academia_id,usuario_id)
        WHERE v.academia_id=$1 AND v.usuario_id=$2 AND COALESCE(s.privacidade->>'publicProfile','true')='true'
          AND (v.papel<>'aluno' OR a.status='ativo'))`, c.academia, c.leitor).Scan(&permitido)
	if err != nil {
		return comentario{}, err
	}
	if !permitido {
		return comentario{}, errNegado
	}
	var id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO comentarios_sociais(academia_id,usuario_id,publicacao_id,chave,conteudo)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`, c.academia, c.leitor, c.post, chave, texto).Scan(&id)
	switch err {
	case nil:
		if err = avisarAutor(ctx, tx, c.academia, c.post, c.leitor, &id); err != nil {
			return comentario{}, err
		}
	case sql.ErrNoRows:
		var anterior string
		err = tx.QueryRowContext(ctx, `SELECT id,conteudo FROM comentarios_sociais WHERE academia_id=$1 AND usuario_id=$2 AND publicacao_id=$3 AND chave=$4`, c.academia, c.leitor, c.post, chave).Scan(&id, &anterior)
		if err != nil {
			return comentario{}, err
		}
		if anterior != texto {
			return comentario{}, errConflito
		}
	default:
		return comentario{}, err
	}
	return lerComentario(tx.QueryRowContext(ctx, lerComentarios+" AND c.id=$5", c.academia, c.leitor, c.post, c.admin, id))
}

func (h handlers) apagarComentario(w http.ResponseWriter, r *http.Request) {
	h.moderarComentario(w, r, func(ctx context.Context, tx *sql.Tx, c conversa, id, autor int64) error {
		if c.leitor != autor && c.leitor != c.dono && !c.admin {
			return errNegado
		}
		_, err := tx.ExecContext(ctx, "DELETE FROM comentarios_sociais WHERE academia_id=$1 AND id=$2", c.academia, id)
		return err
	})
}

func (h handlers) denunciarComentario(w http.ResponseWriter, r *http.Request) {
	h.moderarComentario(w, r, func(ctx context.Context, tx *sql.Tx, c conversa, id, autor int64) error {
		if c.leitor == autor {
			return errNegado
		}
		_, err := tx.ExecContext(ctx, `INSERT INTO denuncias_comentarios(academia_id,comentario_id,usuario_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, c.academia, id, c.leitor)
		return err
	})
}

func (h handlers) revisarComentario(w http.ResponseWriter, r *http.Request) {
	h.moderarComentario(w, r, func(ctx context.Context, tx *sql.Tx, c conversa, id, autor int64) error {
		if !c.admin {
			return errNegado
		}
		_, err := tx.ExecContext(ctx, `UPDATE denuncias_comentarios SET revisada_em=clock_timestamp() WHERE academia_id=$1 AND comentario_id=$2 AND revisada_em IS NULL`, c.academia, id)
		return err
	})
}

func (h handlers) moderarComentario(w http.ResponseWriter, r *http.Request, acao func(context.Context, *sql.Tx, conversa, int64, int64) error) {
	c, ok := h.conversa(w, r)
	if !ok {
		return
	}
	id, ok := idRota(w, r, "comentarioId")
	if !ok {
		return
	}
	ctx := r.Context()
	tx, err := h.db.BeginTx(ctx, nil)
	if falha(w, err) {
		return
	}
	defer tx.Rollback()
	if falha(w, c.verificar(ctx, tx, true)) {
		return
	}
	var autor int64
	err = tx.QueryRowContext(ctx, "SELECT c.usuario_id"+origemComentarios+" AND c.id=$4", c.academia, c.leitor, c.post, id).Scan(&autor)
	if falha(w, err) || falha(w, acao(ctx, tx, c, id, autor)) || falha(w, tx.Commit()) {
		return
	}
	w.WriteHeader(204)
}
