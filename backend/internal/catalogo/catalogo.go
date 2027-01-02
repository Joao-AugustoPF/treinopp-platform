package catalogo

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/arquivos"
	"treinopp/backend/internal/cadastro"
	"treinopp/backend/internal/web"
)

type perfilTreinador struct {
	Nome           string             `json:"nome"`
	Email          string             `json:"email,omitempty"`
	Telefone       string             `json:"telefone,omitempty"`
	DataNascimento string             `json:"dataNascimento,omitempty"`
	CPF            string             `json:"cpf,omitempty"`
	Endereco       *cadastro.Endereco `json:"endereco,omitempty"`
	Status         string             `json:"status,omitempty"`
	Foto           string             `json:"foto,omitempty"`
	Especialidades []string           `json:"especialidades,omitempty"`
	Biografia      string             `json:"biografia,omitempty"`
	Certificacoes  []string           `json:"certificacoes,omitempty"`
}

type treinadorEntrada struct {
	perfilTreinador
	UsuarioID    *int64 `json:"usuarioId,omitempty"`
	FotoID       *int64 `json:"fotoId"`
	FotoAgendaID *int64 `json:"fotoAgendaId"`
}

type edicaoTreinador struct {
	perfilTreinador
	FotoID       json.RawMessage `json:"fotoId"`
	foto         *int64
	FotoAgendaID json.RawMessage `json:"fotoAgendaId"`
	fotoAgenda   *int64
}

func (d *edicaoTreinador) validar() bool {
	if d.FotoID != nil && json.Unmarshal(d.FotoID, &d.foto) != nil {
		return false
	}
	if d.FotoAgendaID != nil && (json.Unmarshal(d.FotoAgendaID, &d.fotoAgenda) != nil || (d.fotoAgenda != nil && *d.fotoAgenda <= 0)) {
		return false
	}
	return d.perfilTreinador.validar() && (d.foto == nil || (*d.foto > 0 && d.Foto == ""))
}

type exercicioEntrada struct {
	Nome      string `json:"nome"`
	Descricao string `json:"descricao"`
	VideoID   *int64 `json:"videoId,omitempty"`
}

func nomeValido(nome string) bool {
	n := utf8.RuneCountInString(nome)
	return n >= 1 && n <= 160 && utf8.ValidString(nome) && !strings.ContainsRune(nome, '\x00')
}

func (e *perfilTreinador) validar() bool {
	e.Nome = strings.Join(strings.Fields(e.Nome), " ")
	e.Email = strings.ToLower(strings.TrimSpace(e.Email))
	if e.Status == "" {
		e.Status = "ativo"
	}
	if !nomeValido(e.Nome) || len(e.Email) > 254 || !web.ValidEmail(e.Email) ||
		!statusTreinadorValido(e.Status) || !cadastro.TextoOpcional(&e.Telefone, 40) ||
		!cadastro.ValidarCPF(&e.CPF) || !cadastro.ValidarEndereco(e.Endereco) ||
		!cadastro.TextoOpcional(&e.Foto, 2048) || !cadastro.TextoOpcional(&e.Biografia, 4000) ||
		len(e.Especialidades) > 30 || len(e.Certificacoes) > 50 {
		return false
	}
	for i := range e.Especialidades {
		if !cadastro.TextoOpcional(&e.Especialidades[i], 120) || e.Especialidades[i] == "" {
			return false
		}
	}
	for i := range e.Certificacoes {
		if !cadastro.TextoOpcional(&e.Certificacoes[i], 160) || e.Certificacoes[i] == "" {
			return false
		}
	}
	if e.DataNascimento != "" {
		d, err := time.Parse("2006-01-02", e.DataNascimento)
		if err != nil || d.Year() < 1 || d.Format("2006-01-02") != e.DataNascimento || e.DataNascimento > time.Now().UTC().Format("2006-01-02") {
			return false
		}
	}
	return true
}

func statusTreinadorValido(s string) bool {
	return s == "ativo" || s == "inativo" || s == "ferias" || s == "afastado"
}

func (e *treinadorEntrada) validar() bool {
	return e.perfilTreinador.validar() && (e.UsuarioID == nil || *e.UsuarioID > 0) &&
		(e.FotoAgendaID == nil || (e.FotoID != nil && *e.FotoAgendaID == *e.FotoID)) &&
		(e.FotoID == nil || (*e.FotoID > 0 && e.Foto == ""))
}

func (e *exercicioEntrada) validar() bool {
	e.Nome = strings.Join(strings.Fields(e.Nome), " ")
	e.Descricao = strings.TrimSpace(e.Descricao)
	return nomeValido(e.Nome) && utf8.RuneCountInString(e.Descricao) <= 2000 && !strings.ContainsRune(e.Descricao, '\x00') && (e.VideoID == nil || *e.VideoID > 0)
}

func idRecurso(w http.ResponseWriter, r *http.Request, nome string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue(nome), 10, 64)
	if err != nil || id <= 0 {
		web.Error(w, 400, "id_invalido", "Identificador inválido.")
		return 0, false
	}
	return id, true
}

func Register(mux *http.ServeMux, db *sql.DB) {
	h := handlers{db}
	mux.HandleFunc("POST /v1/academias/{id}/treinadores", h.criarTreinador)
	mux.HandleFunc("GET /v1/academias/{id}/treinadores", h.listarTreinadores)
	mux.HandleFunc("GET /v1/academias/{id}/especialidades", h.listarEspecialidades)
	mux.HandleFunc("GET /v1/academias/{id}/treinadores/{treinadorId}", h.buscarTreinador)
	mux.HandleFunc("PUT /v1/academias/{id}/treinadores/{treinadorId}", h.atualizarTreinador)
	mux.HandleFunc("DELETE /v1/academias/{id}/treinadores/{treinadorId}", h.inativarTreinador)
	mux.HandleFunc("POST /v1/academias/{id}/exercicios", h.criarExercicio)
	mux.HandleFunc("GET /v1/academias/{id}/exercicios", h.listarExercicios)
	mux.HandleFunc("GET /v1/academias/{id}/exercicios/{exercicioId}", h.buscarExercicio)
	mux.HandleFunc("PUT /v1/academias/{id}/exercicios/{exercicioId}", h.atualizarExercicio)
	mux.HandleFunc("DELETE /v1/academias/{id}/exercicios/{exercicioId}", h.arquivarExercicio)
}

type handlers struct{ db *sql.DB }

var (
	errVinculo  = errors.New("vínculo ativo ausente")
	errAusente  = errors.New("recurso não encontrado")
	errConflito = errors.New("conflito de catálogo")
)

func erroBanco(w http.ResponseWriter, err error) {
	var estado interface{ SQLState() string }
	switch {
	case errors.Is(err, errVinculo):
		web.Error(w, 404, "vinculo_ausente", "Vínculo ativo não encontrado nesta academia.")
	case errors.Is(err, errAusente), errors.Is(err, sql.ErrNoRows):
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
	case errors.Is(err, errConflito), errors.As(err, &estado) && estado.SQLState() == "23505":
		web.Error(w, 409, "duplicado", "Operação em conflito com o cadastro.")
	default:
		web.Error(w, 500, "erro_interno", "Não foi possível concluir a operação.")
	}
}

func (h handlers) criarTreinador(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	var d treinadorEntrada
	if !web.Decode(w, r, &d) {
		return
	}
	if !d.validar() {
		web.Error(w, 400, "dados_invalidos", "Dados do treinador inválidos.")
		return
	}
	id, err := h.inserirTreinador(r, academia, d)
	if err != nil {
		erroBanco(w, err)
		return
	}
	web.JSON(w, 201, map[string]int64{"id": id})
}

func (h handlers) buscarTreinador(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRecurso(w, r, "treinadorId")
	if !ok {
		return
	}
	visibilidade, err := h.visibilidade(r, academia)
	if err != nil {
		erroBanco(w, err)
		return
	}
	item, err := lerTreinador(h.db.QueryRowContext(r.Context(), `SELECT `+colTreinador+` FROM treinadores WHERE academia_id=$1 AND id=$2`, academia, id))
	if err != nil {
		erroBanco(w, err)
		return
	}
	visibilidade.filtrar(&item)
	web.JSON(w, 200, item)
}

func (h handlers) atualizarTreinador(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	id, ok := idRecurso(w, r, "treinadorId")
	if !ok {
		return
	}
	var d edicaoTreinador
	if !web.Decode(w, r, &d) {
		return
	}
	if !d.validar() {
		web.Error(w, 400, "dados_invalidos", "Dados do treinador inválidos.")
		return
	}
	if err := h.alterarTreinador(r, academia, id, &d); err != nil {
		erroBanco(w, err)
		return
	}
	w.WriteHeader(204)
}

func (h handlers) inativarTreinador(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin")
	if !ok {
		return
	}
	id, ok := idRecurso(w, r, "treinadorId")
	if !ok {
		return
	}
	if err := h.alterarTreinador(r, academia, id, nil); err != nil {
		erroBanco(w, err)
		return
	}
	w.WriteHeader(204)
}

func (h handlers) criarExercicio(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "treinador")
	if !ok {
		return
	}
	var d exercicioEntrada
	if !web.Decode(w, r, &d) {
		return
	}
	if !d.validar() {
		web.Error(w, 400, "dados_invalidos", "Dados do exercício inválidos.")
		return
	}
	var id int64
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		erroBanco(w, err)
		return
	}
	defer tx.Rollback()
	if d.VideoID != nil {
		if err = arquivos.ValidarVideo(r.Context(), tx, academia, usuario, *d.VideoID); err != nil {
			erroBanco(w, err)
			return
		}
	}
	err = tx.QueryRowContext(r.Context(), `INSERT INTO exercicios (academia_id,nome,descricao,video_id)
		VALUES ($1,$2,NULLIF($3,''),$4) RETURNING id`, academia, d.Nome, d.Descricao, d.VideoID).Scan(&id)
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		erroBanco(w, err)
		return
	}
	web.JSON(w, 201, map[string]int64{"id": id})
}

func (h handlers) buscarExercicio(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db)
	if !ok {
		return
	}
	id, ok := idRecurso(w, r, "exercicioId")
	if !ok {
		return
	}
	item, err := lerExercicio(h.db.QueryRowContext(r.Context(), `SELECT `+colExercicio+tabelaExercicio+` WHERE e.academia_id=$1 AND e.id=$2`, academia, id))
	if err != nil {
		erroBanco(w, err)
		return
	}
	web.JSON(w, 200, item)
}

func (h handlers) atualizarExercicio(w http.ResponseWriter, r *http.Request) {
	academia, usuario, ok := acesso.Require(w, r, h.db, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRecurso(w, r, "exercicioId")
	if !ok {
		return
	}
	var d exercicioEntrada
	if !web.Decode(w, r, &d) {
		return
	}
	if !d.validar() {
		web.Error(w, 400, "dados_invalidos", "Dados do exercício inválidos.")
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		erroBanco(w, err)
		return
	}
	defer tx.Rollback()
	var videoAtual sql.NullInt64
	err = tx.QueryRowContext(r.Context(), `SELECT video_id FROM exercicios
		WHERE academia_id=$1 AND id=$2 AND arquivado_em IS NULL FOR UPDATE`, academia, id).Scan(&videoAtual)
	if err != nil {
		erroBanco(w, err)
		return
	}
	if d.VideoID != nil {
		if !videoAtual.Valid || videoAtual.Int64 != *d.VideoID {
			if err = arquivos.ValidarVideo(r.Context(), tx, academia, usuario, *d.VideoID); err != nil {
				erroBanco(w, err)
				return
			}
		}
	}
	result, err := tx.ExecContext(r.Context(), `UPDATE exercicios SET nome=$3,descricao=NULLIF($4,''),video_id=$5,atualizado_em=clock_timestamp()
		WHERE academia_id=$1 AND id=$2 AND arquivado_em IS NULL`, academia, id, d.Nome, d.Descricao, d.VideoID)
	if err = alteracao(result, err); err != nil {
		erroBanco(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		erroBanco(w, err)
		return
	}
	w.WriteHeader(204)
}

func (h handlers) arquivarExercicio(w http.ResponseWriter, r *http.Request) {
	academia, _, ok := acesso.Require(w, r, h.db, "admin", "treinador")
	if !ok {
		return
	}
	id, ok := idRecurso(w, r, "exercicioId")
	if !ok {
		return
	}
	result, err := h.db.ExecContext(r.Context(), `UPDATE exercicios SET arquivado_em=COALESCE(arquivado_em,clock_timestamp()),
		atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id)
	if err = alteracao(result, err); err != nil {
		erroBanco(w, err)
		return
	}
	w.WriteHeader(204)
}

func alteracao(result sql.Result, err error) error {
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return errAusente
	}
	return nil
}
