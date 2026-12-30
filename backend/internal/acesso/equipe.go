package acesso

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"errors"
	"net/http"
	"strings"
	"time"

	"treinopp/backend/internal/web"
)

var (
	errEquipeAusente  = errors.New("recurso de equipe não encontrado")
	errEquipeConflito = errors.New("conflito de equipe")
	errEquipeNegado   = errors.New("acesso à equipe negado")
)

type entradaConviteEquipe struct {
	Papel       string `json:"papel"`
	TreinadorID *int64 `json:"treinadorId"`
}

func (e entradaConviteEquipe) valida() bool {
	return (e.Papel == "recepcao" && e.TreinadorID == nil) ||
		(e.Papel == "treinador" && e.TreinadorID != nil && *e.TreinadorID > 0)
}

func resumoConviteEquipe(token string) []byte {
	resumo := sha256.Sum256([]byte(token))
	return resumo[:]
}

func tokenEquipeValido(token string) bool {
	b, err := base64.RawURLEncoding.DecodeString(token)
	return err == nil && len(b) == 32 && base64.RawURLEncoding.EncodeToString(b) == token
}

func gerarConviteEquipe() (string, []byte, error) {
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", nil, err
	}
	token := base64.RawURLEncoding.EncodeToString(b[:])
	return token, resumoConviteEquipe(token), nil
}

func erroEquipe(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	switch {
	case errors.Is(err, errEquipeAusente):
		web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
	case errors.Is(err, errEquipeConflito):
		web.Error(w, 409, "conflito", "Operação em conflito com o cadastro.")
	case errors.Is(err, errEquipeNegado):
		web.Error(w, 403, "acesso_negado", "Acesso negado.")
	default:
		web.Error(w, 500, "erro_interno", "Erro interno.")
	}
	return true
}

func registrarEquipe(mux *http.ServeMux, db *sql.DB) {
	mux.HandleFunc("POST /v1/academias/{id}/equipe/convites", func(w http.ResponseWriter, r *http.Request) {
		academia, usuario, ok := Require(w, r, db, "admin")
		if !ok {
			return
		}
		var entrada entradaConviteEquipe
		if !web.Decode(w, r, &entrada) {
			return
		}
		if !entrada.valida() {
			web.Error(w, 400, "convite_invalido", "Dados do convite inválidos.")
			return
		}
		token, err := emitirConviteEquipe(r.Context(), db, academia, usuario, entrada)
		if erroEquipe(w, err) {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		web.JSON(w, 201, struct {
			Token string `json:"token"`
		}{token})
	})
	mux.HandleFunc("POST /v1/equipe/aceitar", func(w http.ResponseWriter, r *http.Request) {
		usuario := UserID(r)
		if usuario == 0 {
			web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
			return
		}
		var entrada struct {
			Token string `json:"token"`
		}
		if !web.Decode(w, r, &entrada) {
			return
		}
		if !tokenEquipeValido(entrada.Token) {
			web.Error(w, 400, "convite_invalido", "Convite inválido.")
			return
		}
		if !erroEquipe(w, aceitarConviteEquipe(r.Context(), db, usuario, entrada.Token)) {
			w.WriteHeader(204)
		}
	})
	mux.HandleFunc("GET /v1/academias/{id}/equipe", func(w http.ResponseWriter, r *http.Request) {
		academia, usuario, ok := Require(w, r, db, "admin")
		if !ok {
			return
		}
		page, size, ok := web.Pagination(w, r)
		if !ok {
			return
		}
		itens, total, err := listarEquipe(r.Context(), db, academia, usuario, page, size)
		if !erroEquipe(w, err) {
			web.JSON(w, 200, struct {
				Items []membroEquipe `json:"items"`
				Total int64          `json:"total"`
			}{itens, total})
		}
	})
	mux.HandleFunc("GET /v1/academias/{id}/minhas-reservas", func(w http.ResponseWriter, r *http.Request) {
		academia, usuario, ok := Require(w, r, db, "aluno")
		if !ok {
			return
		}
		page, size, ok := web.Pagination(w, r)
		if !ok {
			return
		}
		filtros, ok := lerFiltrosReserva(r)
		if !ok {
			web.Error(w, 400, "filtro_invalido", "Informe o início em RFC3339 e cancelada como true ou false.")
			return
		}
		itens, total, err := minhasReservas(r.Context(), db, academia, usuario, page, size, filtros)
		if !erroEquipe(w, err) {
			web.JSON(w, 200, struct {
				Items []reservaDoAluno `json:"items"`
				Total int64            `json:"total"`
			}{itens, total})
		}
	})
}

// O bloqueio mantém o vínculo ativo durante uma alteração concorrente.
func verificarPapelEquipe(ctx context.Context, tx *sql.Tx, academia, usuario int64, papel string, bloquear bool) error {
	query := `SELECT v.ativo FROM vinculos v WHERE v.academia_id=$1 AND v.usuario_id=$2
		AND EXISTS (SELECT 1 FROM papeis_do_vinculo p WHERE p.academia_id=v.academia_id
		AND p.usuario_id=v.usuario_id AND p.papel=$3)`
	if bloquear {
		query += " FOR SHARE OF v"
	}
	var ativo bool
	err := tx.QueryRowContext(ctx, query, academia, usuario, papel).Scan(&ativo)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && !ativo) {
		return errEquipeNegado
	}
	return err
}

// Emissões e aceites da mesma academia seguem a mesma ordem de bloqueio.
func bloquearAcademiaEquipe(ctx context.Context, tx *sql.Tx, academia int64) error {
	var id int64
	err := tx.QueryRowContext(ctx, `SELECT id FROM academias WHERE id=$1 FOR NO KEY UPDATE`, academia).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return errEquipeAusente
	}
	return err
}

func emitirConviteEquipe(ctx context.Context, db *sql.DB, academia, emissor int64, entrada entradaConviteEquipe) (string, error) {
	token, resumo, err := gerarConviteEquipe()
	if err != nil {
		return "", err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	if err = bloquearAcademiaEquipe(ctx, tx, academia); err != nil {
		return "", err
	}
	if err = verificarPapelEquipe(ctx, tx, academia, emissor, "admin", true); err != nil {
		return "", err
	}
	if entrada.TreinadorID != nil {
		var usuario sql.NullInt64
		var status string
		err = tx.QueryRowContext(ctx, `SELECT usuario_id,status FROM treinadores
			WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, *entrada.TreinadorID).Scan(&usuario, &status)
		if errors.Is(err, sql.ErrNoRows) {
			return "", errEquipeAusente
		}
		if err != nil {
			return "", err
		}
		if usuario.Valid || status == "inativo" {
			return "", errEquipeConflito
		}
		_, err = tx.ExecContext(ctx, `UPDATE convites_equipe SET revogado_em=clock_timestamp()
			WHERE academia_id=$1 AND treinador_id=$2 AND usado_em IS NULL AND revogado_em IS NULL`, academia, *entrada.TreinadorID)
		if err != nil {
			return "", err
		}
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO convites_equipe
		(academia_id, emissor_usuario_id, papel, treinador_id, resumo, expira_em)
		VALUES ($1,$2,$3,$4,$5,clock_timestamp()+interval '24 hours')`,
		academia, emissor, entrada.Papel, entrada.TreinadorID, resumo)
	if err != nil {
		return "", err
	}
	if err = tx.Commit(); err != nil {
		return "", err
	}
	return token, nil
}

func aceitarConviteEquipe(ctx context.Context, db *sql.DB, usuario int64, token string) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	resumo := resumoConviteEquipe(token)
	var academia, emissor int64
	var papel string
	var treinador sql.NullInt64
	err = tx.QueryRowContext(ctx, `SELECT academia_id, emissor_usuario_id, papel, treinador_id
		FROM convites_equipe WHERE resumo=$1`, resumo).Scan(&academia, &emissor, &papel, &treinador)
	if errors.Is(err, sql.ErrNoRows) {
		return errEquipeAusente
	}
	if err != nil {
		return err
	}
	if err = bloquearAcademiaEquipe(ctx, tx, academia); err != nil {
		return err
	}
	// Emissão e aceite bloqueiam o treinador antes de alterar seus convites.
	if treinador.Valid {
		var dono sql.NullInt64
		var status string
		err = tx.QueryRowContext(ctx, `SELECT usuario_id,status FROM treinadores
			WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, treinador.Int64).Scan(&dono, &status)
		if errors.Is(err, sql.ErrNoRows) || (err == nil && (dono.Valid || status == "inativo")) {
			return errEquipeConflito
		}
		if err != nil {
			return err
		}
	}
	if err = verificarPapelEquipe(ctx, tx, academia, emissor, "admin", true); err != nil {
		return err
	}
	var convite int64
	err = tx.QueryRowContext(ctx, `UPDATE convites_equipe SET usado_em=clock_timestamp()
		WHERE resumo=$1 AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > clock_timestamp()
		RETURNING id`, resumo).Scan(&convite)
	if errors.Is(err, sql.ErrNoRows) {
		return errEquipeConflito
	}
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO vinculos (academia_id,usuario_id,ativo)
		VALUES ($1,$2,true) ON CONFLICT (academia_id,usuario_id) DO NOTHING`, academia, usuario)
	if err != nil {
		return err
	}
	var ativo bool
	err = tx.QueryRowContext(ctx, `SELECT ativo FROM vinculos WHERE academia_id=$1 AND usuario_id=$2 FOR UPDATE`,
		academia, usuario).Scan(&ativo)
	if err != nil {
		return err
	}
	if !ativo {
		return errEquipeConflito
	}
	if treinador.Valid {
		var associado bool
		err = tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM treinadores
			WHERE academia_id=$1 AND usuario_id=$2)`, academia, usuario).Scan(&associado)
		if err != nil {
			return err
		}
		if associado {
			return errEquipeConflito
		}
		_, err = tx.ExecContext(ctx, `UPDATE treinadores SET usuario_id=$3
			WHERE academia_id=$1 AND id=$2`, academia, treinador.Int64, usuario)
		if err != nil {
			return err
		}
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel)
		VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, academia, usuario, papel)
	if err != nil {
		return err
	}
	return tx.Commit()
}

type membroEquipe struct {
	Nome        string   `json:"nome,omitempty"`
	UsuarioID   int64    `json:"usuarioId"`
	Papeis      []string `json:"papeis"`
	TreinadorID *int64   `json:"treinadorId,omitempty"`
}

func listarEquipe(ctx context.Context, db *sql.DB, academia, usuario int64, page, size int) ([]membroEquipe, int64, error) {
	itens := make([]membroEquipe, 0, size)
	tx, err := db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	if err = verificarPapelEquipe(ctx, tx, academia, usuario, "admin", false); err != nil {
		return nil, 0, err
	}
	const filtro = ` FROM vinculos v
		LEFT JOIN perfis_sociais s ON s.academia_id=v.academia_id AND s.usuario_id=v.usuario_id
		LEFT JOIN treinadores t ON t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id AND t.status<>'inativo'
		WHERE v.academia_id=$1 AND v.ativo AND EXISTS
		(SELECT 1 FROM papeis_do_vinculo p WHERE p.academia_id=v.academia_id
		AND p.usuario_id=v.usuario_id AND p.papel IN ('admin','recepcao','treinador'))`
	var total int64
	if err = tx.QueryRowContext(ctx, "SELECT count(*)"+filtro, academia).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := tx.QueryContext(ctx, `SELECT v.usuario_id,COALESCE(s.nome,t.nome,''),
		(SELECT string_agg(p.papel, ',' ORDER BY p.papel) FROM papeis_do_vinculo p
		 WHERE p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id),
		t.id`+
		filtro+` ORDER BY v.usuario_id LIMIT $2 OFFSET $3`, academia, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	for rows.Next() {
		var item membroEquipe
		var papeis string
		if err = rows.Scan(&item.UsuarioID, &item.Nome, &papeis, &item.TreinadorID); err != nil {
			rows.Close()
			return nil, 0, err
		}
		item.Papeis = strings.Split(papeis, ",")
		itens = append(itens, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, 0, err
	}
	return itens, total, tx.Commit()
}

type reservaDoAluno struct {
	ID        int64     `json:"id"`
	AulaID    int64     `json:"aulaId"`
	Nome      string    `json:"nome"`
	Inicio    time.Time `json:"inicio"`
	Fim       time.Time `json:"fim"`
	Local     string    `json:"local"`
	Cancelada bool      `json:"cancelada"`
	Presenca  bool      `json:"presenca"`
}

type filtrosReserva struct {
	inicio    *time.Time
	cancelada *bool
}

func lerFiltrosReserva(r *http.Request) (filtrosReserva, bool) {
	var filtros filtrosReserva
	query := r.URL.Query()
	if valores, ok := query["inicio"]; ok {
		inicio, err := time.Parse(time.RFC3339, valores[0])
		if err != nil || len(valores) != 1 || inicio.Year() < 1 {
			return filtros, false
		}
		filtros.inicio = &inicio
	}
	if valores, ok := query["cancelada"]; ok {
		if len(valores) != 1 || (valores[0] != "true" && valores[0] != "false") {
			return filtros, false
		}
		cancelada := valores[0] == "true"
		filtros.cancelada = &cancelada
	}
	return filtros, true
}

func minhasReservas(ctx context.Context, db *sql.DB, academia, usuario int64, page, size int, filtros filtrosReserva) ([]reservaDoAluno, int64, error) {
	itens := make([]reservaDoAluno, 0, size)
	tx, err := db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	if err = verificarPapelEquipe(ctx, tx, academia, usuario, "aluno", false); err != nil {
		return nil, 0, err
	}
	const filtro = ` FROM reservas r JOIN alunos al ON al.academia_id=r.academia_id AND al.id=r.aluno_id
		JOIN aulas a ON a.academia_id=r.academia_id AND a.id=r.aula_id
		WHERE r.academia_id=$1 AND al.usuario_id=$2
		AND ($3::timestamptz IS NULL OR a.inicio >= $3)
		AND ($4::boolean IS NULL OR (r.cancelada_em IS NOT NULL OR a.status='cancelled')=$4)`
	ordem := " ORDER BY a.inicio DESC,r.id DESC"
	if filtros.inicio != nil {
		ordem = " ORDER BY a.inicio,r.id"
	}
	var total int64
	if err = tx.QueryRowContext(ctx, "SELECT count(*)"+filtro, academia, usuario, filtros.inicio, filtros.cancelada).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := tx.QueryContext(ctx, `SELECT r.id,r.aula_id,a.nome,a.inicio,a.fim,a.local,
		(r.cancelada_em IS NOT NULL OR a.status='cancelled'), EXISTS (SELECT 1 FROM presencas p
		 WHERE p.academia_id=r.academia_id AND p.reserva_id=r.id)`+
		filtro+ordem+` LIMIT $5 OFFSET $6`, academia, usuario, filtros.inicio, filtros.cancelada, size, int64(page)*int64(size))
	if err != nil {
		return nil, 0, err
	}
	for rows.Next() {
		var item reservaDoAluno
		if err = rows.Scan(&item.ID, &item.AulaID, &item.Nome, &item.Inicio, &item.Fim, &item.Local, &item.Cancelada, &item.Presenca); err != nil {
			rows.Close()
			return nil, 0, err
		}
		item.Inicio, item.Fim = item.Inicio.UTC(), item.Fim.UTC()
		itens = append(itens, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, 0, err
	}
	return itens, total, tx.Commit()
}
