package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type conversaWhatsApp struct {
	ID              int64      `json:"id"`
	AlunoID         *int64     `json:"alunoId"`
	AlunoNome       *string    `json:"alunoNome"`
	Telefone        string     `json:"telefone"`
	ResponsavelID   *int64     `json:"responsavelId"`
	ResponsavelNome *string    `json:"responsavelNome"`
	Provedor        string     `json:"provedor"`
	UltimaEntrada   *time.Time `json:"ultimaEntrada"`
	UltimaMensagem  *time.Time `json:"ultimaMensagem"`
	Resumo          *string    `json:"resumo"`
	Estado          string     `json:"estado"`
	Bloqueio        *string    `json:"bloqueio"`
}

type itemMensagemWhatsApp struct {
	ID         int64     `json:"id"`
	Direcao    string    `json:"direcao"`
	Tipo       string    `json:"tipo"`
	Conteudo   string    `json:"conteudo"`
	AutorID    *int64    `json:"autorId"`
	AutorNome  *string   `json:"autorNome"`
	OcorridaEm time.Time `json:"ocorridaEm"`
	Estado     string    `json:"estado"`
}

func ponteiroWhatsApp(v sql.NullInt64) *int64 {
	if !v.Valid {
		return nil
	}
	n := v.Int64
	return &n
}

type papelAtendimento struct{ admin, gestao bool }

func papelWhatsApp(ctx context.Context, tx *sql.Tx, academia, usuario int64) (papelAtendimento, error) {
	var p papelAtendimento
	err := tx.QueryRowContext(ctx, `SELECT admin,gestao FROM wa_equipe WHERE academia_id=$1 AND usuario_id=$2`,
		academia, usuario).Scan(&p.admin, &p.gestao)
	if errors.Is(err, sql.ErrNoRows) {
		return p, errAcesso
	}
	return p, err
}

const conversaCamposWhatsApp = `c.id,ct.aluno_id,a.nome,c.telefone,c.responsavel_id,
    coalesce(e.nome,CASE WHEN c.responsavel_id IS NOT NULL THEN 'Atendente '||c.responsavel_id::text END),
    s.provedor,c.ultima_entrada,m.ocorrida_em,m.conteudo,c.estado,s.bloqueio`
const conversaJoinsWhatsApp = ` FROM wa_conversas c
    JOIN wa_situacao_conversas s ON s.academia_id=c.academia_id AND s.conversa_id=c.id
    LEFT JOIN wa_contatos ct ON ct.academia_id=c.academia_id AND ct.telefone=c.telefone AND ct.aluno_id=c.aluno_id
    LEFT JOIN alunos a ON a.academia_id=ct.academia_id AND a.id=ct.aluno_id
    LEFT JOIN wa_equipe e ON e.academia_id=c.academia_id AND e.usuario_id=c.responsavel_id
    LEFT JOIN LATERAL (SELECT ocorrida_em,conteudo FROM wa_mensagens
        WHERE academia_id=c.academia_id AND conversa_id=c.id ORDER BY ocorrida_em DESC,id DESC LIMIT 1) m ON true `

type scannerWhatsApp interface{ Scan(...any) error }

func lerConversaWhatsApp(row scannerWhatsApp) (conversaWhatsApp, error) {
	var c conversaWhatsApp
	err := row.Scan(&c.ID, &c.AlunoID, &c.AlunoNome, &c.Telefone, &c.ResponsavelID, &c.ResponsavelNome,
		&c.Provedor, &c.UltimaEntrada, &c.UltimaMensagem, &c.Resumo, &c.Estado, &c.Bloqueio)
	return c, err
}

func conversaPorIDWhatsApp(ctx context.Context, tx *sql.Tx, academia, id, usuario int64, papel papelAtendimento) (conversaWhatsApp, error) {
	c, err := lerConversaWhatsApp(tx.QueryRowContext(ctx, `SELECT `+conversaCamposWhatsApp+conversaJoinsWhatsApp+
		`WHERE c.academia_id=$1 AND c.id=$2`, academia, id))
	if err != nil {
		return c, err
	}
	if !papel.gestao && (c.ResponsavelID == nil || *c.ResponsavelID != usuario) {
		return c, errAcesso
	}
	return c, nil
}

func idConversaWhatsApp(r *http.Request) (int64, bool) {
	valor := r.PathValue("conversaId")
	id, err := strconv.ParseInt(valor, 10, 64)
	return id, err == nil && id > 0 && strconv.FormatInt(id, 10) == valor
}

// RegistrarAtendimento registra a caixa e as ações sobre conversas existentes.
func RegistrarAtendimento(mux *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}/whatsapp"
	mux.HandleFunc("GET "+base+"/conversas", func(w http.ResponseWriter, r *http.Request) {
		listarConversasWhatsApp(w, r, db)
	})
	mux.HandleFunc("GET "+base+"/conversas/{conversaId}", func(w http.ResponseWriter, r *http.Request) {
		detalharConversaWhatsApp(w, r, db)
	})
	mux.HandleFunc("POST "+base+"/conversas/{conversaId}/acao", func(w http.ResponseWriter, r *http.Request) {
		agirConversaWhatsApp(w, r, db)
	})
	mux.HandleFunc("GET "+base+"/equipe", func(w http.ResponseWriter, r *http.Request) {
		equipeAtendimentoWhatsApp(w, r, db, false)
	})
	mux.HandleFunc("PUT "+base+"/equipe/disponibilidade", func(w http.ResponseWriter, r *http.Request) {
		equipeAtendimentoWhatsApp(w, r, db, true)
	})
	mux.HandleFunc("GET "+base+"/distribuicao", func(w http.ResponseWriter, r *http.Request) {
		distribuicaoAtendimentoWhatsApp(w, r, db, false)
	})
	mux.HandleFunc("PUT "+base+"/distribuicao", func(w http.ResponseWriter, r *http.Request) {
		distribuicaoAtendimentoWhatsApp(w, r, db, true)
	})
}

func acessoAtendimentoWhatsApp(w http.ResponseWriter, r *http.Request, db *sql.DB) (int64, int64, bool) {
	return acesso.Require(w, r, db, "admin", "recepcao", "treinador")
}

func listarConversasWhatsApp(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	academia, usuario, ok := acessoAtendimentoWhatsApp(w, r, db)
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	aluno, ok := web.OptionalID(w, r, "alunoId")
	if !ok {
		return
	}
	estado := r.URL.Query().Get("estado")
	minhas := r.URL.Query().Get("minhas")
	if (estado != "" && estado != "aberta" && estado != "encerrada") ||
		(minhas != "" && minhas != "true" && minhas != "false") ||
		len(r.URL.Query()["estado"]) > 1 || len(r.URL.Query()["minhas"]) > 1 {
		responder(w, errDados)
		return
	}
	tx, err := db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	papel, err := papelWhatsApp(r.Context(), tx, academia, usuario)
	if err != nil {
		responder(w, err)
		return
	}
	const filtros = ` WHERE c.academia_id=$1 AND ($2::boolean OR c.responsavel_id=$3)
        AND ($4::bigint=0 OR ct.aluno_id=$4) AND ($5::text='' OR c.estado=$5)
        AND (NOT $6::boolean OR c.responsavel_id=$3) `
	args := []any{academia, papel.gestao, usuario, aluno, estado, minhas == "true"}
	var total int64
	err = tx.QueryRowContext(r.Context(), `SELECT count(*) FROM wa_conversas c
        LEFT JOIN wa_contatos ct ON ct.academia_id=c.academia_id AND ct.telefone=c.telefone AND ct.aluno_id=c.aluno_id `+filtros, args...).Scan(&total)
	if err != nil {
		responder(w, err)
		return
	}
	args = append(args, page*size, size)
	rows, err := tx.QueryContext(r.Context(), `SELECT `+conversaCamposWhatsApp+conversaJoinsWhatsApp+filtros+
		`ORDER BY coalesce(m.ocorrida_em,c.criada_em) DESC,c.id DESC OFFSET $7 LIMIT $8`, args...)
	if err != nil {
		responder(w, err)
		return
	}
	items := make([]conversaWhatsApp, 0)
	for rows.Next() {
		c, e := lerConversaWhatsApp(rows)
		if e != nil {
			rows.Close()
			responder(w, e)
			return
		}
		items = append(items, c)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		responder(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"items": items, "total": total})
}

func detalharConversaWhatsApp(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	academia, usuario, ok := acessoAtendimentoWhatsApp(w, r, db)
	if !ok {
		return
	}
	id, ok := idConversaWhatsApp(r)
	if !ok {
		responder(w, errDados)
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	tx, err := db.BeginTx(r.Context(), &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	papel, err := papelWhatsApp(r.Context(), tx, academia, usuario)
	if err != nil {
		responder(w, err)
		return
	}
	c, err := conversaPorIDWhatsApp(r.Context(), tx, academia, id, usuario, papel)
	if err != nil {
		responder(w, err)
		return
	}
	var total int64
	err = tx.QueryRowContext(r.Context(), `SELECT count(*) FROM wa_mensagens WHERE academia_id=$1 AND conversa_id=$2`, academia, id).Scan(&total)
	if err != nil {
		responder(w, err)
		return
	}
	rows, err := tx.QueryContext(r.Context(), `SELECT m.id,m.direcao,m.tipo,m.conteudo,m.autor_id,
        coalesce(e.nome,CASE WHEN m.autor_id IS NOT NULL THEN 'Atendente '||m.autor_id::text END),m.ocorrida_em,m.estado
        FROM wa_mensagens m LEFT JOIN wa_equipe e ON e.academia_id=m.academia_id AND e.usuario_id=m.autor_id
        WHERE m.academia_id=$1 AND m.conversa_id=$2 ORDER BY m.ocorrida_em DESC,m.id DESC OFFSET $3 LIMIT $4`,
		academia, id, page*size, size)
	if err != nil {
		responder(w, err)
		return
	}
	items := make([]itemMensagemWhatsApp, 0)
	for rows.Next() {
		var m itemMensagemWhatsApp
		if err = rows.Scan(&m.ID, &m.Direcao, &m.Tipo, &m.Conteudo, &m.AutorID, &m.AutorNome, &m.OcorridaEm, &m.Estado); err != nil {
			rows.Close()
			responder(w, err)
			return
		}
		items = append(items, m)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		responder(w, err)
		return
	}
	web.JSON(w, 200, map[string]any{"conversa": c, "mensagens": map[string]any{"items": items, "total": total}})
}

func listarEquipeWhatsApp(ctx context.Context, tx *sql.Tx, academia int64) ([]atendenteWhatsApp, error) {
	rows, err := tx.QueryContext(ctx, `SELECT e.usuario_id,e.nome,e.treinador_id,coalesce(d.disponivel,true),
        (SELECT count(*) FROM wa_conversas c WHERE c.academia_id=e.academia_id
            AND c.responsavel_id=e.usuario_id AND c.estado='aberta')
        FROM wa_equipe e LEFT JOIN wa_atendentes d ON d.academia_id=e.academia_id AND d.usuario_id=e.usuario_id
        WHERE e.academia_id=$1 ORDER BY e.nome,e.usuario_id`, academia)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	itens := make([]atendenteWhatsApp, 0)
	for rows.Next() {
		var a atendenteWhatsApp
		if err = rows.Scan(&a.UsuarioID, &a.Nome, &a.TreinadorID, &a.Disponivel, &a.Carga); err != nil {
			return nil, err
		}
		itens = append(itens, a)
	}
	return itens, rows.Err()
}

func equipeAtendimentoWhatsApp(w http.ResponseWriter, r *http.Request, db *sql.DB, alterar bool) {
	academia, usuario, ok := acessoAtendimentoWhatsApp(w, r, db)
	if !ok {
		return
	}
	var entrada struct {
		Disponivel *bool `json:"disponivel"`
	}
	if alterar {
		if !web.Decode(w, r, &entrada) {
			return
		}
		if entrada.Disponivel == nil {
			responder(w, errDados)
			return
		}
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	if alterar {
		if err = travarDistribuicaoWhatsApp(r.Context(), tx, academia); err != nil {
			responder(w, err)
			return
		}
	}
	if _, err = papelWhatsApp(r.Context(), tx, academia, usuario); err != nil {
		responder(w, err)
		return
	}
	if alterar {
		_, err = tx.ExecContext(r.Context(), `INSERT INTO wa_atendentes(academia_id,usuario_id,disponivel) VALUES ($1,$2,$3)
            ON CONFLICT (academia_id,usuario_id) DO UPDATE SET disponivel=EXCLUDED.disponivel`, academia, usuario, *entrada.Disponivel)
		if err != nil {
			responder(w, err)
			return
		}
	}
	itens, err := listarEquipeWhatsApp(r.Context(), tx, academia)
	if err != nil {
		responder(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		responder(w, err)
		return
	}
	if alterar {
		for _, a := range itens {
			if a.UsuarioID == usuario {
				web.JSON(w, 200, a)
				return
			}
		}
		responder(w, errAcesso)
		return
	}
	web.JSON(w, 200, map[string]any{"items": itens})
}

func distribuicaoAtendimentoWhatsApp(w http.ResponseWriter, r *http.Request, db *sql.DB, alterar bool) {
	academia, _, ok := acesso.Require(w, r, db, "admin")
	if !ok {
		return
	}
	var entrada struct {
		Modo string `json:"modo"`
	}
	if alterar {
		if !web.Decode(w, r, &entrada) {
			return
		}
		if entrada.Modo != "manual" && entrada.Modo != "menor_carga" && entrada.Modo != "treinador" {
			responder(w, errDados)
			return
		}
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	if alterar {
		if err = travarDistribuicaoWhatsApp(r.Context(), tx, academia); err != nil {
			responder(w, err)
			return
		}
		_, err = tx.ExecContext(r.Context(), `INSERT INTO wa_distribuicao(academia_id,modo) VALUES ($1,$2)
            ON CONFLICT (academia_id) DO UPDATE SET modo=EXCLUDED.modo`, academia, entrada.Modo)
		if err != nil {
			responder(w, err)
			return
		}
	}
	modo, err := modoDistribuicao(r.Context(), tx, academia)
	if err != nil {
		responder(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		responder(w, err)
		return
	}
	web.JSON(w, 200, map[string]string{"modo": modo})
}

type acaoAtendimentoWhatsApp struct {
	Acao                  string          `json:"acao"`
	EstadoEsperado        string          `json:"estadoEsperado"`
	ResponsavelEsperadoID json.RawMessage `json:"responsavelEsperadoId"`
	ResponsavelID         *int64          `json:"responsavelId"`
}

func validarAcaoWhatsApp(a acaoAtendimentoWhatsApp) (*int64, bool) {
	if a.EstadoEsperado != "aberta" && a.EstadoEsperado != "encerrada" {
		return nil, false
	}
	var esperado *int64
	if len(a.ResponsavelEsperadoID) == 0 || json.Unmarshal(a.ResponsavelEsperadoID, &esperado) != nil || (esperado != nil && *esperado < 1) {
		return nil, false
	}
	switch a.Acao {
	case "transferir":
		return esperado, a.ResponsavelID != nil && *a.ResponsavelID > 0
	case "assumir", "enfileirar", "encerrar", "reabrir":
		return esperado, a.ResponsavelID == nil
	}
	return nil, false
}

func mesmoResponsavelWhatsApp(a, b *int64) bool {
	return (a == nil && b == nil) || (a != nil && b != nil && *a == *b)
}

func agirConversaWhatsApp(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	academia, usuario, ok := acessoAtendimentoWhatsApp(w, r, db)
	if !ok {
		return
	}
	id, ok := idConversaWhatsApp(r)
	if !ok {
		responder(w, errDados)
		return
	}
	var entrada acaoAtendimentoWhatsApp
	if !web.Decode(w, r, &entrada) {
		return
	}
	esperado, ok := validarAcaoWhatsApp(entrada)
	if !ok {
		responder(w, errDados)
		return
	}
	tx, err := db.BeginTx(r.Context(), nil)
	if err != nil {
		responder(w, err)
		return
	}
	defer tx.Rollback()
	if err = travarDistribuicaoWhatsApp(r.Context(), tx, academia); err != nil {
		responder(w, err)
		return
	}
	papel, err := papelWhatsApp(r.Context(), tx, academia, usuario)
	if err != nil {
		responder(w, err)
		return
	}
	var atual sql.NullInt64
	var alterado bool
	var estado string
	err = tx.QueryRowContext(r.Context(), `SELECT c.estado,c.responsavel_id, coalesce(s.bloqueio='contato_alterado',false) FROM wa_conversas c JOIN wa_situacao_conversas s ON s.academia_id=c.academia_id AND s.conversa_id=c.id WHERE c.academia_id=$1 AND c.id=$2 FOR UPDATE OF c`, academia, id).Scan(&estado, &atual, &alterado)
	if err != nil {
		responder(w, err)
		return
	}
	responsavel := ponteiroWhatsApp(atual)
	if !papel.gestao && (responsavel == nil || *responsavel != usuario) {
		responder(w, errAcesso)
		return
	}
	if alterado || estado != entrada.EstadoEsperado || !mesmoResponsavelWhatsApp(responsavel, esperado) {
		responder(w, errConflito)
		return
	}
	var aluno sql.NullInt64
	err = tx.QueryRowContext(r.Context(), `SELECT ct.aluno_id FROM wa_conversas c
        LEFT JOIN wa_contatos ct ON ct.academia_id=c.academia_id AND ct.telefone=c.telefone AND ct.aluno_id=c.aluno_id
        WHERE c.academia_id=$1 AND c.id=$2`, academia, id).Scan(&aluno)
	if err != nil {
		responder(w, err)
		return
	}
	alunoID := ponteiroWhatsApp(aluno)
	valido := false
	if responsavel != nil {
		valido, err = atendenteElegivel(r.Context(), tx, academia, alunoID, *responsavel, false)
		if err != nil {
			responder(w, err)
			return
		}
	}
	meu := responsavel != nil && *responsavel == usuario
	outroValido := responsavel != nil && !meu && valido
	// A gestão pode recuperar atendimento órfão. A transferência de outro atendente exige administração.
	switch entrada.Acao {
	case "assumir":
		if estado != "aberta" || (responsavel != nil && (valido || !papel.admin)) {
			responder(w, errConflito)
			return
		}
		elegivel, e := travarAtendenteWhatsApp(r.Context(), tx, academia, alunoID, usuario)
		if e != nil {
			responder(w, e)
			return
		}
		if !elegivel {
			responder(w, errAcesso)
			return
		}
		_, err = tx.ExecContext(r.Context(), `UPDATE wa_conversas SET responsavel_id=$3 WHERE academia_id=$1 AND id=$2`, academia, id, usuario)
		if err == nil {
			err = registrarAtribuicao(r.Context(), tx, academia, usuario)
		}
	case "transferir":
		if estado != "aberta" {
			responder(w, errConflito)
			return
		}
		if (outroValido && !papel.admin) || (responsavel != nil && !valido && !papel.admin) {
			responder(w, errAcesso)
			return
		}
		if responsavel != nil && *responsavel == *entrada.ResponsavelID {
			responder(w, errConflito)
			return
		}
		elegivel, e := travarAtendenteWhatsApp(r.Context(), tx, academia, alunoID, *entrada.ResponsavelID)
		if e != nil {
			responder(w, e)
			return
		}
		if !elegivel {
			responder(w, errConflito)
			return
		}
		_, err = tx.ExecContext(r.Context(), `UPDATE wa_conversas SET responsavel_id=$3 WHERE academia_id=$1 AND id=$2`, academia, id, *entrada.ResponsavelID)
		if err == nil {
			err = registrarAtribuicao(r.Context(), tx, academia, *entrada.ResponsavelID)
		}
	case "enfileirar":
		if estado != "aberta" || responsavel == nil {
			responder(w, errConflito)
			return
		}
		if !meu && !papel.admin {
			responder(w, errAcesso)
			return
		}
		_, err = tx.ExecContext(r.Context(), `UPDATE wa_conversas SET responsavel_id=NULL WHERE academia_id=$1 AND id=$2`, academia, id)
	case "encerrar":
		if estado != "aberta" {
			responder(w, errConflito)
			return
		}
		if outroValido || (responsavel != nil && !meu && !papel.admin) {
			responder(w, errAcesso)
			return
		}
		_, err = tx.ExecContext(r.Context(), `UPDATE wa_conversas SET estado='encerrada',encerrada_em=clock_timestamp()
            WHERE academia_id=$1 AND id=$2`, academia, id)
	case "reabrir":
		if estado != "encerrada" {
			responder(w, errConflito)
			return
		}
		if outroValido || (responsavel != nil && !meu && !papel.admin) {
			responder(w, errAcesso)
			return
		}
		_, err = tx.ExecContext(r.Context(), `UPDATE wa_conversas SET estado='aberta',encerrada_em=NULL,responsavel_id=NULL
            WHERE academia_id=$1 AND id=$2`, academia, id)
		if err == nil {
			err = atribuirConversa(r.Context(), tx, academia, id, alunoID, nil, true)
		}
	}
	if err != nil {
		responder(w, err)
		return
	}
	c, err := lerConversaWhatsApp(tx.QueryRowContext(r.Context(), `SELECT `+conversaCamposWhatsApp+conversaJoinsWhatsApp+
		`WHERE c.academia_id=$1 AND c.id=$2`, academia, id))
	if err != nil {
		responder(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		responder(w, err)
		return
	}
	web.JSON(w, 200, c)
}
