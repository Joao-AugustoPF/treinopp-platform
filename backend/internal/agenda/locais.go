package agenda

import (
	"net/http"
	"strings"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type localAula struct {
	Nome string `json:"nome"`
}

func (h handlers) listarLocais(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT nome FROM locais_aula WHERE academia_id=$1 ORDER BY chave`, academia)
	if responderErro(w, err) {
		return
	}
	defer rows.Close()
	nomes := []string{}
	for rows.Next() {
		var nome string
		if responderErro(w, rows.Scan(&nome)) {
			return
		}
		nomes = append(nomes, nome)
	}
	if !responderErro(w, rows.Err()) {
		web.JSON(w, http.StatusOK, nomes)
	}
}

func (h handlers) cadastrarLocal(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin", "recepcao")
	if !ok {
		return
	}
	var local localAula
	if !web.Decode(w, r, &local) {
		return
	}
	local.Nome = strings.Join(strings.Fields(local.Nome), " ")
	if !textoValido(local.Nome) {
		web.Error(w, http.StatusBadRequest, "local_invalido", "Informe um local de até 160 caracteres.")
		return
	}
	err := h.db.QueryRowContext(r.Context(), `INSERT INTO locais_aula (academia_id, nome)
		VALUES ($1,$2) ON CONFLICT (academia_id,chave) DO UPDATE SET nome=locais_aula.nome RETURNING nome`,
		academia, local.Nome).Scan(&local.Nome)
	if !responderErro(w, err) {
		web.JSON(w, http.StatusOK, local)
	}
}
