package ia

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"

	"treinopp/backend/internal/arquivos"
	"treinopp/backend/internal/web"
)

type conteudoMaterial struct {
	Versao      int    `json:"versao"`
	Tipo        string `json:"tipo"`
	Titulo      string `json:"titulo"`
	Texto       string `json:"texto"`
	Atendimento bool   `json:"atendimento"`
	VideoID     *int64 `json:"videoId,omitempty"`
}

type material struct {
	ID string `json:"id"`
	conteudoMaterial
}

func (m conteudoMaterial) valido() bool {
	if m.Versao < 0 || !textoChat(m.Titulo, 120) || !textoChat(m.Texto, 32000) || (m.Tipo == "video") != (m.VideoID != nil) {
		return false
	}
	switch m.Tipo {
	case "duvida":
		return textoChat(m.Texto, 600)
	case "video":
		return *m.VideoID > 0
	case "metodo", "protocolo", "documento", "pdf", "exemplo":
		return true
	}
	return false
}

func listarMateriais(db *sql.DB) func(http.ResponseWriter, *http.Request, int64, int64) {
	return func(w http.ResponseWriter, r *http.Request, a, u int64) {
		rows, err := db.QueryContext(r.Context(), `SELECT id,versao,tipo,titulo,texto,atendimento,video_id FROM ia_materiais WHERE academia_id=$1 AND usuario_id=$2 ORDER BY lower(titulo),id`, a, u)
		if err != nil {
			ErroHTTP(w, ErrInterno)
			return
		}
		defer rows.Close()
		lista := []material{}
		for rows.Next() {
			var m material
			if rows.Scan(&m.ID, &m.Versao, &m.Tipo, &m.Titulo, &m.Texto, &m.Atendimento, &m.VideoID) != nil {
				ErroHTTP(w, ErrInterno)
				return
			}
			lista = append(lista, m)
		}
		respostaMesa(w, struct {
			Materiais []material `json:"materiais"`
		}{lista}, rows.Err())
	}
}

func gravarMaterial(db *sql.DB) func(http.ResponseWriter, *http.Request, int64, int64) {
	return func(w http.ResponseWriter, r *http.Request, a, u int64) {
		var b conteudoMaterial
		if !web.Decode(w, r, &b) {
			return
		}
		b.Titulo = strings.TrimSpace(b.Titulo)
		b.Texto = strings.TrimSpace(b.Texto)
		m := material{r.PathValue("codigo"), b}
		err := salvarMaterial(r.Context(), db, a, u, &m)
		respostaMesa(w, m, err)
	}
}

func salvarMaterial(ctx context.Context, db *sql.DB, a, u int64, m *material) error {
	if !m.valido() {
		return ErrEntrada
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if m.VideoID != nil {
		if err = arquivos.ValidarVideo(ctx, tx, a, u, *m.VideoID); err != nil {
			return err
		}
	}
	if m.Versao == 0 {
		var ativo bool
		if err = tx.QueryRowContext(ctx, "SELECT ativo FROM vinculos WHERE academia_id=$1 AND usuario_id=$2 FOR UPDATE", a, u).Scan(&ativo); err != nil {
			return err
		}
		if !ativo {
			return ErrAcesso
		}
		var total int
		if err = tx.QueryRowContext(ctx, "SELECT count(*) FROM ia_materiais WHERE academia_id=$1 AND usuario_id=$2", a, u).Scan(&total); err != nil {
			return err
		}
		if total >= 64 {
			return ErrEntrada
		}
		err = tx.QueryRowContext(ctx, `INSERT INTO ia_materiais (academia_id,usuario_id,id,titulo,tipo,texto,atendimento,video_id)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING versao`, a, u, m.ID, m.Titulo, m.Tipo, m.Texto, m.Atendimento, m.VideoID).Scan(&m.Versao)
	} else {
		err = tx.QueryRowContext(ctx, `UPDATE ia_materiais SET titulo=$4,tipo=$5,texto=$6,atendimento=$7,video_id=$8,versao=versao+1
  WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND versao=$9 RETURNING versao`, a, u, m.ID, m.Titulo, m.Tipo, m.Texto, m.Atendimento, m.VideoID, m.Versao).Scan(&m.Versao)
	}
	if errors.Is(err, sql.ErrNoRows) {
		return conflitoTarefa
	}
	if err != nil {
		return err
	}
	return tx.Commit()
}

func removerMaterial(db *sql.DB) func(http.ResponseWriter, *http.Request, int64, int64) {
	return func(w http.ResponseWriter, r *http.Request, a, u int64) {
		var b struct {
			Versao int `json:"versao"`
		}
		if !web.Decode(w, r, &b) {
			return
		}
		if b.Versao < 1 {
			ErroHTTP(w, ErrEntrada)
			return
		}
		err := db.QueryRowContext(r.Context(), "DELETE FROM ia_materiais WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND versao=$4 RETURNING versao", a, u, r.PathValue("codigo"), b.Versao).Scan(&b.Versao)
		if errors.Is(err, sql.ErrNoRows) {
			err = conflitoTarefa
		}
		respostaMesa(w, b, err)
	}
}

// Janelas sobrepostas mantêm frases perto de uma quebra. Cada documento contribui
// com seu trecho mais relevante. O WhatsApp só lê material liberado pelo autor.
const trechosBiblioteca = `WITH recortes AS (
 SELECT id,titulo,substr(texto,pos,600) AS trecho,pos FROM ia_materiais
 CROSS JOIN LATERAL generate_series(1,length(texto),500) AS pos
 WHERE academia_id=$1 AND usuario_id=$3 AND (NOT $4 OR atendimento)
), classificados AS (
 SELECT *, (SELECT coalesce(sum(
  CASE WHEN strpos(translate(lower(titulo),'áàâãéêíóôõúç','aaaaeeiooouc'),termo)>0 THEN 3 ELSE 0 END+
  CASE WHEN strpos(translate(lower(trecho),'áàâãéêíóôõúç','aaaaeeiooouc'),termo)>0 THEN 1 ELSE 0 END),0)
  FROM unnest($2::text[]) termo) AS relevancia FROM recortes
), melhores AS (
 SELECT DISTINCT ON (id) * FROM classificados ORDER BY id,relevancia DESC,pos
)
SELECT titulo,trecho FROM melhores WHERE relevancia>0 OR cardinality($2::text[])=0
ORDER BY relevancia DESC,lower(titulo),id LIMIT 8`
