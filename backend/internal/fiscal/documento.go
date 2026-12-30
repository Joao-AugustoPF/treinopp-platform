package fiscal

import (
	"database/sql"
	"net/http"
	"strconv"

	"treinopp/backend/internal/nacional"
	"treinopp/backend/internal/web"
)

func baixarDocumento(db *sql.DB, c *nacional.Cliente) func(http.ResponseWriter, *http.Request, int64) {
	return func(w http.ResponseWriter, r *http.Request, a int64) {
		w.Header().Set("Cache-Control", "no-store")
		id, err := strconv.ParseInt(r.PathValue("notaId"), 10, 64)
		if err != nil || id < 1 {
			web.Error(w, 400, "id_invalido", "Informe a nota fiscal.")
			return
		}
		ctx := r.Context()
		var chave, dps, ambiente, doc string
		var b []byte
		err = db.QueryRowContext(ctx, `SELECT chave,id_dps,ambiente,documento,xml_autorizado
 FROM fiscal_notas WHERE academia_id=$1 AND id=$2 AND situacao='emitida'`, a, id).Scan(&chave, &dps, &ambiente, &doc, &b)
		if err != nil {
			falha(w, err)
			return
		}
		if len(b) == 0 {
			atual, _, err := emissorDoEspaco(ctx, db, c, a)
			p, ok := atual.Perfil(a)
			if err != nil || !ok || p.Documento != doc || p.Ambiente != ambiente {
				web.Error(w, 409, "perfil_original", "Restaure o certificado do prestador e o ambiente da nota para consultar o XML.")
				return
			}
			b, err = atual.Documento(ctx, a, dps, chave)
			if err != nil {
				web.Error(w, 503, "xml_indisponivel", "O XML autorizado não está disponível. Tente a consulta novamente, sem emitir outra nota.")
				return
			}
			_, err = db.ExecContext(ctx, `UPDATE fiscal_notas SET xml_autorizado=$3 WHERE academia_id=$1 AND id=$2 AND chave=$4 AND xml_autorizado IS NULL`, a, id, b, chave)
			if err != nil {
				falha(w, err)
				return
			}
		}
		web.JSON(w, 200, struct {
			Chave string `json:"chave"`
			XML   []byte `json:"xml"`
		}{chave, b})
	}
}
