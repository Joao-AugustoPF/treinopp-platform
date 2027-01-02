package catalogo

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/arquivos"
	"treinopp/backend/internal/cadastro"
	"treinopp/backend/internal/web"
)

type pagina struct {
	Page   int
	Size   int
	Q      string
	Status string
}

func obterPagina(w http.ResponseWriter, r *http.Request) (pagina, bool) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return pagina{}, false
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if !utf8.ValidString(q) || utf8.RuneCountInString(q) > 160 || strings.ContainsRune(q, '\x00') {
		web.Error(w, 400, "filtro_invalido", "Filtro inválido.")
		return pagina{}, false
	}
	return pagina{Page: page, Size: size, Q: q}, true
}

type treinadorItem struct {
	ID int64 `json:"id"`
	perfilTreinador
	FotoID        *int64    `json:"fotoId,omitempty"`
	FotoAgendaID  *int64    `json:"fotoAgendaId,omitempty"`
	DiasAvaliacao []int     `json:"diasAvaliacao"`
	UsuarioID     *int64    `json:"usuarioId,omitempty"`
	CriadoEm      time.Time `json:"criadoEm"`
	AtualizadoEm  time.Time `json:"atualizadoEm"`
}

type visibilidadeTreinador struct {
	usuario int64
	equipe  bool
	admin   bool
}

func (v visibilidadeTreinador) filtrar(t *treinadorItem) {
	titular := t.UsuarioID != nil && *t.UsuarioID == v.usuario
	if v.admin || titular {
		return
	}
	t.DataNascimento = ""
	t.CPF = ""
	t.Endereco = nil
	if !v.equipe {
		t.FotoID = nil
		if t.Status != "ativo" {
			t.FotoAgendaID = nil
			t.DiasAvaliacao = []int{}
		}
		t.Email = ""
		t.Telefone = ""
		t.UsuarioID = nil
	}
}

type exercicioItem struct {
	MoveKit      json.RawMessage `json:"movekit,omitempty"`
	VideoID      *int64          `json:"videoId,omitempty"`
	ID           int64           `json:"id"`
	Nome         string          `json:"nome"`
	Descricao    string          `json:"descricao,omitempty"`
	ArquivadoEm  *time.Time      `json:"arquivadoEm,omitempty"`
	CriadoEm     time.Time       `json:"criadoEm"`
	AtualizadoEm time.Time       `json:"atualizadoEm"`
}

type scanner interface{ Scan(...any) error }

const colTreinador = `id,nome,email,usuario_id,COALESCE(telefone,''),COALESCE(to_char(data_nascimento,'YYYY-MM-DD'),''),
	COALESCE(cpf,''),endereco,status,COALESCE(foto,''),foto_id,especialidades,COALESCE(biografia,''),certificacoes,criado_em,atualizado_em,
	foto_agenda_id,COALESCE((SELECT json_agg(DISTINCT d.dia_semana ORDER BY d.dia_semana) FROM disponibilidade_semanal d
		WHERE d.academia_id=treinadores.academia_id AND d.treinador_id=treinadores.id),'[]'::json)`
const colExercicio = `e.id,e.nome,COALESCE(e.descricao,''),arquivado_em,criado_em,atualizado_em,c.ficha,e.video_id`
const tabelaExercicio = ` FROM exercicios e LEFT JOIN catalogo_movekit c ON c.id=e.movekit_id`

func lerTreinador(row scanner) (treinadorItem, error) {
	var t treinadorItem
	var endereco, especialidades, certificacoes, dias []byte
	err := row.Scan(&t.ID, &t.Nome, &t.Email, &t.UsuarioID, &t.Telefone, &t.DataNascimento, &t.CPF, &endereco, &t.Status,
		&t.Foto, &t.FotoID, &especialidades, &t.Biografia, &certificacoes, &t.CriadoEm, &t.AtualizadoEm, &t.FotoAgendaID, &dias)
	if errors.Is(err, sql.ErrNoRows) {
		return t, errAusente
	}
	if err != nil {
		return t, err
	}
	t.Endereco, err = cadastro.LerEndereco(endereco)
	if err != nil {
		return t, err
	}
	if err = json.Unmarshal(especialidades, &t.Especialidades); err != nil {
		return t, err
	}
	if err = json.Unmarshal(certificacoes, &t.Certificacoes); err != nil {
		return t, err
	}
	if err = json.Unmarshal(dias, &t.DiasAvaliacao); err != nil {
		return t, err
	}
	t.CriadoEm, t.AtualizadoEm = t.CriadoEm.UTC(), t.AtualizadoEm.UTC()
	return t, nil
}

func lerExercicio(row scanner) (exercicioItem, error) {
	var e exercicioItem
	var ficha []byte
	err := row.Scan(&e.ID, &e.Nome, &e.Descricao, &e.ArquivadoEm, &e.CriadoEm, &e.AtualizadoEm, &ficha, &e.VideoID)
	e.MoveKit = ficha
	if errors.Is(err, sql.ErrNoRows) {
		return e, errAusente
	}
	if err != nil {
		return e, err
	}
	if e.ArquivadoEm != nil {
		u := e.ArquivadoEm.UTC()
		e.ArquivadoEm = &u
	}
	e.CriadoEm, e.AtualizadoEm = e.CriadoEm.UTC(), e.AtualizadoEm.UTC()
	return e, nil
}

func (h handlers) visibilidade(r *http.Request, academia int64) (visibilidadeTreinador, error) {
	v := visibilidadeTreinador{usuario: acesso.UserID(r)}
	err := h.db.QueryRowContext(r.Context(), `SELECT
		EXISTS (SELECT 1 FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel='admin'),
		EXISTS (SELECT 1 FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2
			AND papel IN ('admin','recepcao','treinador'))`, academia, v.usuario).Scan(&v.admin, &v.equipe)
	return v, err
}

func (h handlers) listarEspecialidades(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT DISTINCT ON (lower(e.nome)) e.nome
		FROM treinadores t CROSS JOIN LATERAL jsonb_array_elements_text(t.especialidades) AS e(nome)
		WHERE t.academia_id=$1 ORDER BY lower(e.nome), t.id`, academia)
	if err != nil {
		erroBanco(w, err)
		return
	}
	defer rows.Close()
	nomes := []string{}
	for rows.Next() {
		var nome string
		if err = rows.Scan(&nome); err != nil {
			erroBanco(w, err)
			return
		}
		nomes = append(nomes, nome)
	}
	if err = rows.Err(); err != nil {
		erroBanco(w, err)
		return
	}
	web.JSON(w, http.StatusOK, nomes)
}

func (h handlers) listarTreinadores(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	p, ok := obterPagina(w, r)
	if !ok {
		return
	}
	if valores, existe := r.URL.Query()["status"]; existe {
		if len(valores) != 1 || !statusTreinadorValido(valores[0]) {
			web.Error(w, 400, "filtro_invalido", "Status inválido.")
			return
		}
		p.Status = valores[0]
	}
	visibilidade, err := h.visibilidade(r, academia)
	if err != nil {
		erroBanco(w, err)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		erroBanco(w, err)
		return
	}
	defer tx.Rollback()
	const filtro = ` FROM treinadores WHERE academia_id=$1 AND ($3='' OR status=$3)
		AND (strpos(lower(nome),lower($2::text))>0 OR ($4::boolean AND strpos(lower(email),lower($2::text))>0))`
	var total int64
	if err = tx.QueryRowContext(r.Context(), `SELECT count(*)`+filtro, academia, p.Q, p.Status, visibilidade.equipe).Scan(&total); err != nil {
		erroBanco(w, err)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT `+colTreinador+filtro+` ORDER BY lower(nome),id LIMIT $5 OFFSET $6`, academia, p.Q, p.Status, visibilidade.equipe, p.Size, int64(p.Page)*int64(p.Size))
	if err != nil {
		erroBanco(w, err)
		return
	}
	items := make([]treinadorItem, 0, p.Size)
	for rows.Next() {
		item, e := lerTreinador(rows)
		if e != nil {
			rows.Close()
			erroBanco(w, e)
			return
		}
		visibilidade.filtrar(&item)
		items = append(items, item)
	}
	err = rows.Err()
	rows.Close()
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		erroBanco(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items, "total": total})
}

func (h handlers) listarExercicios(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	p, ok := obterPagina(w, r)
	if !ok {
		return
	}
	filtros := r.URL.Query()
	dificuldade := filtros.Get("dificuldade")
	if filtros.Has("dificuldade") && (len(filtros["dificuldade"]) != 1 ||
		(dificuldade != "Iniciante" && dificuldade != "Intermediário" && dificuldade != "Avançado")) {
		web.Error(w, http.StatusBadRequest, "filtro_invalido", "Dificuldade inválida.")
		return
	}
	modelo := r.URL.Query().Get("modeloEquipamento")
	if r.URL.Query().Has("modeloEquipamento") && (modelo == "" || len(modelo) > 48 || len(r.URL.Query()["modeloEquipamento"]) != 1 || r.URL.Query().Has("equipamento")) {
		web.Error(w, 400, "filtro_invalido", "Modelo de equipamento inválido.")
		return
	}
	equipamento, musculo, destaques, ok := filtrosExercicios(w, r)
	if !ok {
		return
	}
	tx, err := h.db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		erroBanco(w, err)
		return
	}
	defer tx.Rollback()
	if modelo != "" {
		var existe bool
		if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT FROM catalogo_equipamentos WHERE codigo=$1)`, modelo).Scan(&existe); err != nil {
			erroBanco(w, err)
			return
		}
		if !existe {
			web.Error(w, 400, "filtro_invalido", "Modelo de equipamento inválido.")
			return
		}
	}
	if len(destaques) > 0 {
		var encontrados int
		if err = tx.QueryRowContext(r.Context(), `SELECT count(*) FROM catalogo_movekit WHERE id=ANY($1::text[])`, destaques).Scan(&encontrados); err != nil {
			erroBanco(w, err)
			return
		}
		if encontrados != len(destaques) {
			web.Error(w, 400, "filtro_invalido", "Destaques inválidos.")
			return
		}
	}
	const filtro = tabelaExercicio + ` WHERE e.academia_id=$1 AND e.arquivado_em IS NULL
		AND ($3::text='' OR c.ficha->>'dificuldade'=$3)
		AND ($4::text='' OR (c.ficha->'equipamentos') ? $4)
		AND ($5::text='' OR (c.ficha->'principais') ? $5)
		AND ($6::text='' OR c.id IN (SELECT movekit_id FROM equipamentos_movekit WHERE modelo=$6))
		AND strpos(translate(lower(e.nome||' '||coalesce(c.busca,'')), 'áàâãéêíóôõúç', 'aaaaeeiooouc'),
			translate(lower($2::text), 'áàâãéêíóôõúç', 'aaaaeeiooouc'))>0`
	var total int64
	if err = tx.QueryRowContext(r.Context(), `SELECT count(*)`+filtro, academia, p.Q, dificuldade, equipamento, musculo, modelo).Scan(&total); err != nil {
		erroBanco(w, err)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT `+colExercicio+filtro+` ORDER BY array_position($7::text[],c.id) NULLS LAST,lower(e.nome),e.id LIMIT $8 OFFSET $9`, academia, p.Q, dificuldade, equipamento, musculo, modelo, destaques, p.Size, int64(p.Page)*int64(p.Size))
	if err != nil {
		erroBanco(w, err)
		return
	}
	items := make([]exercicioItem, 0, p.Size)
	for rows.Next() {
		item, e := lerExercicio(rows)
		if e != nil {
			rows.Close()
			erroBanco(w, e)
			return
		}
		items = append(items, item)
	}
	err = rows.Err()
	rows.Close()
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		erroBanco(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items, "total": total})
}

func listaJSON(lista []string) string {
	if lista == nil {
		return "[]"
	}
	b, _ := json.Marshal(lista)
	return string(b)
}

func bloquearAcademia(ctx context.Context, tx *sql.Tx, academia int64) error {
	var id int64
	err := tx.QueryRowContext(ctx, `SELECT id FROM academias WHERE id=$1 FOR NO KEY UPDATE`, academia).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return errAusente
	}
	return err
}

func vinculoAtivo(ctx context.Context, tx *sql.Tx, academia, usuario int64) error {
	var ativo bool
	err := tx.QueryRowContext(ctx, `SELECT ativo FROM vinculos WHERE academia_id=$1 AND usuario_id=$2 FOR UPDATE`, academia, usuario).Scan(&ativo)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && !ativo) {
		return errVinculo
	}
	return err
}

func (h handlers) inserirTreinador(r *http.Request, academia int64, d treinadorEntrada) (int64, error) {
	ctx := r.Context()
	tx, err := h.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	if err = bloquearAcademia(ctx, tx, academia); err != nil {
		return 0, err
	}
	if d.UsuarioID != nil {
		if err = vinculoAtivo(ctx, tx, academia, *d.UsuarioID); err != nil {
			return 0, err
		}
	}
	var id int64
	if d.FotoID != nil {
		if err = arquivos.ValidarFotoTreinador(ctx, tx, academia, acesso.UserID(r), *d.FotoID); err != nil {
			return 0, err
		}
	}
	err = tx.QueryRowContext(ctx, `INSERT INTO treinadores (academia_id,usuario_id,nome,email,telefone,data_nascimento,cpf,endereco,status,
		foto,especialidades,biografia,certificacoes,foto_id,foto_agenda_id) VALUES ($1,$2,$3,$4,NULLIF($5,''),NULLIF($6,'')::date,NULLIF($7,''),
		$8::jsonb,$9,NULLIF($10,''),$11::jsonb,NULLIF($12,''),$13::jsonb,$14,$15) RETURNING id`,
		academia, d.UsuarioID, d.Nome, d.Email, d.Telefone, d.DataNascimento, d.CPF, cadastro.EnderecoSQL(d.Endereco), d.Status,
		d.Foto, listaJSON(d.Especialidades), d.Biografia, listaJSON(d.Certificacoes), d.FotoID, d.FotoAgendaID).Scan(&id)
	if err != nil {
		return 0, err
	}
	if d.UsuarioID != nil && d.Status != "inativo" {
		if _, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel)
			VALUES ($1,$2,'treinador') ON CONFLICT DO NOTHING`, academia, *d.UsuarioID); err != nil {
			return 0, err
		}
	}
	return id, tx.Commit()
}

// A mesma ordem de bloqueios é usada na emissão e no aceite de convites da equipe.
func (h handlers) alterarTreinador(r *http.Request, academia, id int64, d *edicaoTreinador) error {
	ctx := r.Context()
	tx, err := h.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = bloquearAcademia(ctx, tx, academia); err != nil {
		return err
	}
	var usuario sql.NullInt64
	var status string
	var foto, fotoAgenda *int64
	err = tx.QueryRowContext(ctx, `SELECT usuario_id,status,foto_id,foto_agenda_id FROM treinadores WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, id).Scan(&usuario, &status, &foto, &fotoAgenda)
	if errors.Is(err, sql.ErrNoRows) {
		return errAusente
	}
	if err != nil {
		return err
	}
	novoStatus := "inativo"
	if d != nil {
		novoStatus = d.Status
	}
	if usuario.Valid && novoStatus != "inativo" && status == "inativo" {
		if err = vinculoAtivo(ctx, tx, academia, usuario.Int64); err != nil {
			return err
		}
	}
	if d == nil {
		_, err = tx.ExecContext(ctx, `UPDATE treinadores SET status='inativo',atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id)
	} else {
		if d.foto != nil {
			if err = arquivos.ValidarFotoTreinador(ctx, tx, academia, acesso.UserID(r), *d.foto); err != nil {
				return err
			}
		}
		// A autorização vale somente para a imagem escolhida, inclusive em edições de clientes antigos.
		if d.FotoID != nil || d.Foto != "" {
			foto = d.foto
			if fotoAgenda != nil && (foto == nil || *foto != *fotoAgenda) {
				fotoAgenda = nil
			}
		}
		if d.FotoAgendaID != nil {
			fotoAgenda = d.fotoAgenda
			if fotoAgenda != nil && (foto == nil || *foto != *fotoAgenda) {
				return errConflito
			}
		}
		_, err = tx.ExecContext(ctx, `UPDATE treinadores SET nome=$3,email=$4,telefone=NULLIF($5,''),data_nascimento=NULLIF($6,'')::date,
			cpf=NULLIF($7,''),endereco=$8::jsonb,status=$9,foto=NULLIF($10,''),especialidades=$11::jsonb,
			biografia=NULLIF($12,''),certificacoes=$13::jsonb,atualizado_em=clock_timestamp(),
			foto_id=$14,foto_agenda_id=$15 WHERE academia_id=$1 AND id=$2`,
			academia, id, d.Nome, d.Email, d.Telefone, d.DataNascimento, d.CPF, cadastro.EnderecoSQL(d.Endereco), d.Status,
			d.Foto, listaJSON(d.Especialidades), d.Biografia, listaJSON(d.Certificacoes), foto, fotoAgenda)
	}
	if err != nil {
		return err
	}
	if novoStatus == "inativo" {
		if _, err = tx.ExecContext(ctx, `UPDATE convites_equipe SET revogado_em=clock_timestamp()
			WHERE academia_id=$1 AND treinador_id=$2 AND usado_em IS NULL AND revogado_em IS NULL`, academia, id); err != nil {
			return err
		}
		if usuario.Valid {
			if _, err = tx.ExecContext(ctx, `DELETE FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel='treinador'`, academia, usuario.Int64); err != nil {
				return err
			}
		}
	} else if status == "inativo" && usuario.Valid {
		if _, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel)
			VALUES ($1,$2,'treinador') ON CONFLICT DO NOTHING`, academia, usuario.Int64); err != nil {
			return err
		}
	}
	return tx.Commit()
}
