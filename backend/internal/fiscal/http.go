package fiscal

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/nacional"
	"treinopp/backend/internal/web"
)

type configuracao struct {
	ProducaoPainel   bool              `json:"producaoPainel,omitempty"`
	Ativa            bool              `json:"ativa"`
	PlanosIDs        []int64           `json:"planosIds"`
	Disponivel       bool              `json:"disponivel"`
	Ambiente         *string           `json:"ambiente"`
	RequerReativacao bool              `json:"requerReativacao"`
	Cadastro         string            `json:"cadastro"`
	Validade         *time.Time        `json:"validadeCertificado,omitempty"`
	Prestador        *nacional.DadosA1 `json:"prestador,omitempty"`
}

type nota struct {
	Ambiente       string  `json:"ambiente"`
	ID             int64   `json:"id"`
	PagamentoID    int64   `json:"pagamentoId"`
	AlunoID        int64   `json:"alunoId"`
	PlanoID        int64   `json:"planoId"`
	Competencia    string  `json:"competencia"`
	ValorCentavos  int64   `json:"valorCentavos"`
	Situacao       string  `json:"situacao"`
	Chave          *string `json:"chave"`
	PrecisaRevisao bool    `json:"precisaRevisao"`
	Orientacao     string  `json:"orientacao"`
}

func orientacao(motivo, situacao string, revisao bool) string {
	if revisao {
		return "Revise a situação fiscal do pagamento estornado junto ao emissor."
	}
	switch motivo {
	case "dados":
		return "Corrija o nome e o CPF do aluno e solicite novo processamento."
	case "emissor":
		return "Restaure o perfil do emissor vinculado à nota e solicite novo processamento."
	case "rejeicao":
		return "Verifique os dados e a configuração fiscal do emissor antes de reprocessar."
	case "indisponivel":
		return "Consulte novamente o resultado antes de tentar emitir."
	case "limite":
		return "O limite automático foi atingido. Consulte a nota manualmente."
	case "estorno":
		return "O pagamento foi estornado antes da emissão."
	}
	if situacao == "enviando" {
		return "Aguarde a confirmação da emissão."
	}
	return ""
}

func perfilVinculado(p nacional.Perfil, documento, ambiente sql.NullString, serie sql.NullInt64) bool {
	numero, err := strconv.Atoi(p.Serie)
	return err == nil && documento.Valid && ambiente.Valid && serie.Valid &&
		documento.String == p.Documento && ambiente.String == p.Ambiente && serie.Int64 == int64(numero)
}

func lerConfiguracao(ctx context.Context, db *sql.DB, c *nacional.Cliente, academia int64) (configuracao, error) {
	var out configuracao
	var planos []byte
	var documento, ambiente sql.NullString
	var serie sql.NullInt64
	err := db.QueryRowContext(ctx, `SELECT coalesce(c.ativa,false),c.documento,c.ambiente,c.serie,
        coalesce((SELECT json_agg(plano_id ORDER BY plano_id) FROM fiscal_planos WHERE academia_id=$1),'[]'::json)
        FROM (SELECT $1::bigint AS academia_id) a LEFT JOIN fiscal_configuracoes c USING (academia_id)`, academia).
		Scan(&out.Ativa, &documento, &ambiente, &serie, &planos)
	if err != nil {
		return out, err
	}
	if err = json.Unmarshal(planos, &out.PlanosIDs); err != nil {
		return out, err
	}
	out.Cadastro = c.ModoCadastro(academia)
	out.ProducaoPainel = c.ProducaoPainel(academia)
	atual, dados, err := emissorDoEspaco(ctx, db, c, academia)
	if errors.Is(err, nacional.ErrConfiguracao) {
		out.Cadastro = "bloqueado"
	} else if err != nil {
		return out, err
	}
	out.Prestador = dados
	out.Validade = atual.Validade(academia)
	if p, ok := atual.Perfil(academia); ok {
		out.Disponivel = true
		out.Ambiente = &p.Ambiente
		out.RequerReativacao = out.Ativa && !perfilVinculado(p, documento, ambiente, serie)
	} else {
		out.RequerReativacao = out.Ativa
	}
	if out.RequerReativacao {
		out.Ativa = false
	}
	return out, nil
}

func salvarConfiguracao(ctx context.Context, db *sql.DB, c *nacional.Cliente, academia int64, ativa bool, planos []int64) (int, string, string, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return 0, "", "", err
	}
	defer tx.Rollback()
	if _, err = bloquearConfiguracao(ctx, tx, academia); err != nil {
		return 0, "", "", err
	}
	var documento, ambiente, serie any
	if ativa {
		atual, _, err := emissorDoEspaco(ctx, tx, c, academia)
		if err != nil && !errors.Is(err, nacional.ErrConfiguracao) {
			return 0, "", "", err
		}
		p, ok := atual.Perfil(academia)
		if !ok {
			return 409, "emissor_indisponivel", "Configure o emissor e confira a validade do certificado antes de ativar.", nil
		}
		numero, err := strconv.Atoi(p.Serie)
		if err != nil {
			return 0, "", "", err
		}
		documento, ambiente, serie = p.Documento, p.Ambiente, numero
	}
	if planos == nil || len(planos) > 1000 {
		return 400, "planos_invalidos", "Informe uma lista de planos válidos.", nil
	}
	vistos := map[int64]bool{}
	for _, id := range planos {
		if id < 1 || vistos[id] {
			return 400, "planos_invalidos", "Informe planos distintos e válidos.", nil
		}
		vistos[id] = true
	}
	_, err = tx.ExecContext(ctx, `UPDATE fiscal_configuracoes SET ativa=$2,documento=$3,ambiente=$4,serie=$5 WHERE academia_id=$1`, academia, ativa, documento, ambiente, serie)
	if err != nil {
		return 0, "", "", err
	}
	_, err = tx.ExecContext(ctx, "DELETE FROM fiscal_planos WHERE academia_id=$1", academia)
	if err != nil {
		return 0, "", "", err
	}
	for _, id := range planos {
		var valido int64
		err = tx.QueryRowContext(ctx, "SELECT id FROM planos WHERE academia_id=$1 AND id=$2 AND ativo FOR SHARE", academia, id).Scan(&valido)
		if errors.Is(err, sql.ErrNoRows) {
			return 400, "planos_invalidos", "Selecione planos ativos deste espaço.", nil
		}
		if err != nil {
			return 0, "", "", err
		}
		_, err = tx.ExecContext(ctx, "INSERT INTO fiscal_planos (academia_id,plano_id) VALUES ($1,$2)", academia, id)
		if err != nil {
			return 0, "", "", err
		}
	}
	return 200, "", "", tx.Commit()
}

const colNota = `id,pagamento_id,aluno_id,plano_id,to_char(competencia,'YYYY-MM'),
    valor_centavos,situacao,chave,precisa_revisao,motivo,ambiente`

type scanner interface{ Scan(...any) error }

func lerNota(row scanner) (nota, error) {
	var n nota
	var motivo string
	err := row.Scan(&n.ID, &n.PagamentoID, &n.AlunoID, &n.PlanoID, &n.Competencia, &n.ValorCentavos,
		&n.Situacao, &n.Chave, &n.PrecisaRevisao, &motivo, &n.Ambiente)
	n.Orientacao = orientacao(motivo, n.Situacao, n.PrecisaRevisao)
	return n, err
}

func falha(w http.ResponseWriter, err error) {
	if errors.Is(err, sql.ErrNoRows) {
		web.Error(w, 404, "nota_nao_encontrada", "Nota não encontrada neste espaço.")
		return
	}
	web.Error(w, 500, "erro_interno", "Não foi possível concluir a operação fiscal.")
}

func Registrar(mux *http.ServeMux, db *sql.DB, c *nacional.Cliente) {
	registrar := func(pattern string, fn func(http.ResponseWriter, *http.Request, int64)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			academia, _, ok := acesso.Require(w, r, db, "admin")
			if ok {
				fn(w, r, academia)
			}
		})
	}
	registrar("PUT /v1/academias/{id}/fiscal/emissor", func(w http.ResponseWriter, r *http.Request, a int64) {
		cadastrarEmissor(w, r, db, c, a)
	})
	registrar("GET /v1/academias/{id}/fiscal/configuracao", func(w http.ResponseWriter, r *http.Request, a int64) {
		out, err := lerConfiguracao(r.Context(), db, c, a)
		if err != nil {
			falha(w, err)
			return
		}
		web.JSON(w, 200, out)
	})
	registrar("PUT /v1/academias/{id}/fiscal/configuracao", func(w http.ResponseWriter, r *http.Request, a int64) {
		var in struct {
			Ativa     *bool   `json:"ativa"`
			PlanosIDs []int64 `json:"planosIds"`
		}
		if !web.Decode(w, r, &in) {
			return
		}
		if in.Ativa == nil {
			web.Error(w, 400, "configuracao_invalida", "Informe se a emissão está ativa.")
			return
		}
		status, code, msg, err := salvarConfiguracao(r.Context(), db, c, a, *in.Ativa, in.PlanosIDs)
		if err != nil {
			falha(w, err)
			return
		}
		if status != 200 {
			web.Error(w, status, code, msg)
			return
		}
		out, err := lerConfiguracao(r.Context(), db, c, a)
		if err != nil {
			falha(w, err)
			return
		}
		web.JSON(w, 200, out)
	})
	registrar("GET /v1/academias/{id}/fiscal/notas/{notaId}/xml", baixarDocumento(db, c))
	registrar("GET /v1/academias/{id}/fiscal/notas", func(w http.ResponseWriter, r *http.Request, a int64) {
		page, size, ok := web.Pagination(w, r)
		if !ok {
			return
		}
		situacao := r.URL.Query().Get("situacao")
		switch situacao {
		case "", "pendente", "dados_pendentes", "enviando", "incerta", "rejeitada", "emitida", "bloqueada":
		default:
			web.Error(w, 400, "filtro_invalido", "Situação inválida.")
			return
		}
		if len(r.URL.Query()["situacao"]) > 1 {
			web.Error(w, 400, "filtro_invalido", "Informe uma única situação.")
			return
		}
		var total int64
		if err := db.QueryRowContext(r.Context(), "SELECT count(*) FROM fiscal_notas WHERE academia_id=$1 AND ($2='' OR situacao=$2)", a, situacao).Scan(&total); err != nil {
			falha(w, err)
			return
		}
		rows, err := db.QueryContext(r.Context(), "SELECT "+colNota+" FROM fiscal_notas WHERE academia_id=$1 AND ($2='' OR situacao=$2) ORDER BY id DESC LIMIT $3 OFFSET $4", a, situacao, size, page*size)
		if err != nil {
			falha(w, err)
			return
		}
		defer rows.Close()
		items := []nota{}
		for rows.Next() {
			n, err := lerNota(rows)
			if err != nil {
				falha(w, err)
				return
			}
			items = append(items, n)
		}
		if err = rows.Err(); err != nil {
			falha(w, err)
			return
		}
		web.JSON(w, 200, struct {
			Items []nota `json:"items"`
			Total int64  `json:"total"`
		}{items, total})
	})
	registrar("POST /v1/academias/{id}/fiscal/notas/{notaId}/reprocessar", func(w http.ResponseWriter, r *http.Request, a int64) {
		id, err := strconv.ParseInt(r.PathValue("notaId"), 10, 64)
		if err != nil || id < 1 {
			web.Error(w, 400, "id_invalido", "Identificador de nota inválido.")
			return
		}
		if r.Body != nil {
			b, err := io.ReadAll(io.LimitReader(r.Body, 2))
			if err != nil || len(b) > 0 {
				web.Error(w, 400, "corpo_invalido", "Esta operação não recebe corpo.")
				return
			}
		}
		t, err := assumir(r.Context(), db, c, a, id, true)
		if err != nil {
			falha(w, err)
			return
		}
		if t != nil {
			if err = executar(r.Context(), db, t); err != nil {
				falha(w, err)
				return
			}
		}
		n, err := lerNota(db.QueryRowContext(r.Context(), "SELECT "+colNota+" FROM fiscal_notas WHERE academia_id=$1 AND id=$2", a, id))
		if err != nil {
			falha(w, err)
			return
		}
		web.JSON(w, 200, n)
	})
}
