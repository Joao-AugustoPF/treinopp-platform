package treinos

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"

	"treinopp/backend/internal/web"
)

const contagemModelos = `SELECT m.modelo,count(*) AS total
 FROM equipamentos_movekit m JOIN exercicios x ON x.movekit_id=m.movekit_id
 WHERE x.academia_id=$1 AND x.arquivado_em IS NULL GROUP BY m.modelo`

// A classificação também protege nomes reservados por equipamentos arquivados.
const cadastrados = `SELECT m.codigo,bool_or(e.arquivado_em IS NULL) AS ativo
 FROM catalogo_equipamentos m JOIN equipamentos_classificados e
 ON e.academia_id=$1 AND (e.modelo=m.codigo OR lower(btrim(e.nome))=lower(m.nome))
 GROUP BY m.codigo`

func (a *api) catalogoEquipamentos(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	var items json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `WITH salvos AS (`+cadastrados+`), contagens AS (`+contagemModelos+`)
 SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
 'modelo',m.codigo,'nome',m.nome,'categoria',m.categoria,'tipo',m.tipo,
 'apelidos',m.apelidos,'totalExercicios',coalesce(c.total,0),
 'estado',CASE WHEN s.ativo THEN 'ativo' WHEN s.ativo IS FALSE THEN 'arquivado' ELSE 'disponivel' END
 )) ORDER BY m.ordem),'[]'::jsonb) FROM catalogo_equipamentos m
 LEFT JOIN salvos s ON s.codigo=m.codigo LEFT JOIN contagens c ON c.modelo=m.codigo`, academia).Scan(&items)
	if err != nil {
		responderErro(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items})
}

func (a *api) adicionarEquipamentos(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	var entrada struct {
		Modelos []string `json:"modelos"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	n := len(entrada.Modelos)
	if n == 0 || n > 250 {
		responderErro(w, errDados)
		return
	}
	for _, codigo := range entrada.Modelos {
		if !textoValido(codigo, 48) {
			responderErro(w, errDados)
			return
		}
	}
	// A mesma instrução valida o conjunto inteiro e evita duplicar ações concorrentes.
	var validos, novos int
	err := a.db.QueryRowContext(r.Context(), `WITH salvos AS (`+cadastrados+`),
 escolha AS (SELECT * FROM catalogo_equipamentos WHERE codigo=ANY($2::text[])),
 inseridos AS (
 INSERT INTO equipamentos_treino(academia_id,nome,tipo,modelo)
 SELECT $1,m.nome,m.tipo,m.codigo FROM escolha m
 WHERE (SELECT count(*) FROM escolha)=cardinality($2::text[])
 AND NOT EXISTS(SELECT FROM salvos s WHERE s.codigo=m.codigo)
 ORDER BY m.codigo ON CONFLICT DO NOTHING RETURNING id)
 SELECT (SELECT count(*) FROM escolha),(SELECT count(*) FROM inseridos)`, academia, entrada.Modelos).Scan(&validos, &novos)
	if err != nil {
		responderErro(w, err)
		return
	}
	if validos != n {
		responderErro(w, errDados)
		return
	}
	web.JSON(w, 200, map[string]int{"adicionados": novos, "ignorados": n - novos})
}

func (a *api) validarModeloEquipamento(r *http.Request, e *entradaEquipamento) error {
	if !e.valido() {
		return errDados
	}
	if e.Modelo == nil {
		return nil
	}
	var tipo *string
	err := a.db.QueryRowContext(r.Context(), `SELECT tipo FROM catalogo_equipamentos WHERE codigo=$1`, *e.Modelo).Scan(&tipo)
	if errors.Is(err, sql.ErrNoRows) {
		return errDados
	}
	if err != nil {
		return err
	}
	if e.Tipo != nil && (tipo == nil || *e.Tipo != *tipo) {
		return errDados
	}
	e.Tipo = tipo
	return nil
}
