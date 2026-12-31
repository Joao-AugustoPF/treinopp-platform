package treinos

import (
	"database/sql"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

func filtrosEquipamentos(r *http.Request) (string, []string, string, bool) {
	q := r.URL.Query()
	busca := strings.TrimSpace(q.Get("q"))
	ordem := q.Get("ordem")
	if len(q["q"]) > 1 || !utf8.ValidString(busca) || utf8.RuneCountInString(busca) > 160 || strings.ContainsRune(busca, '\x00') ||
		len(q["ordem"]) > 1 || q.Has("ordem") && ordem != "nome" && ordem != "exercicios" {
		return "", nil, "", false
	}
	tipos := []string{}
	if q.Has("tipos") {
		if len(q["tipos"]) != 1 || len(q.Get("tipos")) > 500 {
			return "", nil, "", false
		}
		tipos = strings.Split(q.Get("tipos"), ",")
		vistos := make(map[string]bool)
		for _, tipo := range tipos {
			if !tipoEquipamentoValido(tipo) || vistos[tipo] {
				return "", nil, "", false
			}
			vistos[tipo] = true
		}
	}
	return busca, tipos, ordem, true
}

type equipamento struct {
	ID              int64      `json:"id"`
	Modelo          string     `json:"modelo,omitempty"`
	Nome            string     `json:"nome"`
	Tipo            string     `json:"tipo,omitempty"`
	Imagem          string     `json:"imagem,omitempty"`
	TotalExercicios int64      `json:"totalExercicios"`
	ArquivadoEm     *time.Time `json:"arquivadoEm,omitempty"`
}

type entradaEquipamento struct {
	Modelo *string `json:"modelo"`
	Nome   string  `json:"nome"`
	Tipo   *string `json:"tipo"`
	Imagem *string `json:"imagem"`
}

func (e *entradaEquipamento) valido() bool {
	e.Nome = strings.TrimSpace(e.Nome)
	return textoValido(e.Nome, 160) && (e.Modelo == nil || textoValido(*e.Modelo, 48)) && (e.Tipo == nil || tipoEquipamentoValido(*e.Tipo)) &&
		(e.Imagem == nil || imagemEquipamentoValida(*e.Imagem))
}

func (a *api) criarEquipamento(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	var e entradaEquipamento
	if !web.Decode(w, r, &e) {
		return
	}
	if err := a.validarModeloEquipamento(r, &e); err != nil {
		responderErro(w, err)
		return
	}
	var id int64
	err := a.db.QueryRowContext(r.Context(), `INSERT INTO equipamentos_treino(academia_id,nome,tipo,imagem,modelo)
 VALUES ($1,$2,NULLIF($3,''),NULLIF($4,''),$5) RETURNING id`, academia, e.Nome, e.Tipo, e.Imagem, e.Modelo).Scan(&id)
	if err != nil {
		responderErro(w, err)
		return
	}
	criado(w, id)
}

func (a *api) editarEquipamento(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "equipamentoId")
	if !ok {
		return
	}
	var e entradaEquipamento
	if !web.Decode(w, r, &e) {
		return
	}
	if err := a.validarModeloEquipamento(r, &e); err != nil {
		responderErro(w, err)
		return
	}
	var achado int64
	err := a.db.QueryRowContext(r.Context(), `UPDATE equipamentos_treino
 SET nome=$3,tipo=NULLIF($4,''),imagem=NULLIF($5,''),modelo=$6 WHERE academia_id=$1 AND id=$2 AND arquivado_em IS NULL RETURNING id`,
		academia, id, e.Nome, e.Tipo, e.Imagem, e.Modelo).Scan(&achado)
	if err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

func (a *api) listarEquipamentos(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	q, tipos, ordem, ok := filtrosEquipamentos(r)
	if !ok {
		responderErro(w, errDados)
		return
	}
	tx, err := a.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		responderErro(w, err)
		return
	}
	defer tx.Rollback()
	const filtro = ` FROM equipamentos_classificados e LEFT JOIN catalogo_equipamentos m ON e.modelo=m.codigo
 WHERE e.academia_id=$1 AND e.arquivado_em IS NULL
 AND strpos(translate(lower(concat_ws(' ',e.nome,m.nome,array_to_string(m.apelidos,' '))),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc'),
 translate(lower($2::text),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc'))>0 AND (cardinality($3::text[])=0 OR e.tipo=ANY($3::text[]))`
	var total int64
	if err = tx.QueryRowContext(r.Context(), `SELECT count(*)`+filtro, academia, q, tipos).Scan(&total); err != nil {
		responderErro(w, err)
		return
	}
	ordemSQL := " lower(nome),id"
	if ordem == "exercicios" {
		ordemSQL = " total DESC,lower(nome),id"
	}
	rows, err := tx.QueryContext(r.Context(), `WITH contagens AS (
 SELECT t.tipo,count(*) AS total FROM exercicios x JOIN catalogo_movekit c ON c.id=x.movekit_id
 CROSS JOIN LATERAL jsonb_array_elements_text(c.ficha->'equipamentos') t(tipo)
 WHERE x.academia_id=$1 AND x.arquivado_em IS NULL GROUP BY t.tipo
 ), por_modelo AS (`+contagemModelos+`),
 filtrados AS (SELECT e.id,e.nome,coalesce(e.tipo,'') AS tipo,coalesce(e.imagem,'') AS imagem,
 coalesce(e.modelo,'') AS modelo, coalesce(CASE WHEN e.modelo IS NULL THEN c.total ELSE m.total END,0) AS total
 FROM (SELECT e.*`+filtro+`) e
 LEFT JOIN contagens c ON c.tipo=e.tipo LEFT JOIN por_modelo m ON m.modelo=e.modelo)
 SELECT id,nome,tipo,imagem,modelo,total FROM filtrados ORDER BY `+ordemSQL+` LIMIT $4 OFFSET $5`,
		academia, q, tipos, size, int64(page)*int64(size))
	if err != nil {
		responderErro(w, err)
		return
	}
	itens := make([]equipamento, 0, size)
	for rows.Next() {
		var e equipamento
		if err = rows.Scan(&e.ID, &e.Nome, &e.Tipo, &e.Imagem, &e.Modelo, &e.TotalExercicios); err != nil {
			rows.Close()
			responderErro(w, err)
			return
		}
		itens = append(itens, e)
	}
	err = rows.Err()
	rows.Close()
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		responderErro(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": itens, "total": total})
}

func (a *api) arquivarEquipamento(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRota(w, r, "equipamentoId")
	if !ok {
		return
	}
	var achado int64
	err := a.db.QueryRowContext(r.Context(), `UPDATE equipamentos_treino SET arquivado_em=COALESCE(arquivado_em,clock_timestamp())
 WHERE academia_id=$1 AND id=$2 RETURNING id`, academia, id).Scan(&achado)
	if err != nil {
		responderErro(w, err)
		return
	}
	w.WriteHeader(204)
}

func tipoEquipamentoValido(s string) bool {
	switch s {
	case "Anilha", "Banco", "Barra", "Barra fixa", "Barras paralelas", "Bastão", "Bicicleta", "Bola medicinal", "Bola suíça", "Cadeira", "Caixote", "Corda naval", "Disco deslizante", "Elástico", "Fitas de suspensão", "Halter", "Kettlebell", "Landmine", "Máquina", "Mochila", "Parede", "Polia", "Poste ou bastão de apoio", "Rack de agachamento", "Rolo de punho", "Rolo miofascial", "Toalha", "Trenó":
		return true
	}
	return false
}
func imagemEquipamentoValida(s string) bool {
	switch s {
	case "halter", "banco", "barra", "kettlebell", "anilha", "bola":
		return true
	}
	return false
}
