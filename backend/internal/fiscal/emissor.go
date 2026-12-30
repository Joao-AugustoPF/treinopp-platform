package fiscal

import (
	"context"
	"database/sql"
	"errors"
	"net/http"

	"treinopp/backend/internal/nacional"
	"treinopp/backend/internal/web"
)

type consulta interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

func emissorDoEspaco(ctx context.Context, q consulta, c *nacional.Cliente, a int64) (*nacional.Cliente, *nacional.DadosA1, error) {
	if c.ModoCadastro(a) == "operador" {
		return c, nil, nil
	}
	var b []byte
	err := q.QueryRowContext(ctx, "SELECT conteudo FROM fiscal_emissores_a1 WHERE academia_id=$1", a).Scan(&b)
	if errors.Is(err, sql.ErrNoRows) {
		return c, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	return c.Abrir(a, b)
}

// Todas as escritas no perfil e na ativação disputam o mesmo bloqueio.
func bloquearConfiguracao(ctx context.Context, tx *sql.Tx, a int64) (bool, error) {
	if _, err := tx.ExecContext(ctx, `INSERT INTO fiscal_configuracoes (academia_id) VALUES ($1) ON CONFLICT DO NOTHING`, a); err != nil {
		return false, err
	}
	var ativa bool
	err := tx.QueryRowContext(ctx, "SELECT ativa FROM fiscal_configuracoes WHERE academia_id=$1 FOR UPDATE", a).Scan(&ativa)
	return ativa, err
}

func gravarEmissor(ctx context.Context, db *sql.DB, c *nacional.Cliente, a int64, b []byte, d nacional.DadosA1) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	ativa, err := bloquearConfiguracao(ctx, tx, a)
	if err != nil {
		return err
	}
	if ativa {
		return errAtivo
	}
	// Um cofre sem chave válida não pode sobrescrever o cadastro anterior.
	if _, _, err = emissorDoEspaco(ctx, tx, c, a); err != nil {
		return err
	}
	var pendente bool
	ambiente := "homologacao"
	if c.ProducaoPainel(a) {
		ambiente = "producao"
	}
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM fiscal_notas WHERE academia_id=$1
  AND situacao NOT IN ('emitida','bloqueada') AND
  (documento<>$2 OR serie<>$3::integer OR ambiente<>$4))`, a, d.Documento, d.Serie, ambiente).Scan(&pendente)
	if err != nil {
		return err
	}
	if pendente {
		return errPendente
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO fiscal_emissores_a1 (academia_id,conteudo) VALUES ($1,$2)
 ON CONFLICT (academia_id) DO UPDATE SET conteudo=excluded.conteudo`, a, b)
	if err != nil {
		return err
	}
	return tx.Commit()
}

var errAtivo = errors.New("emissão ativa")
var errPendente = errors.New("nota em andamento")

func cadastrarEmissor(w http.ResponseWriter, r *http.Request, db *sql.DB, c *nacional.Cliente, a int64) {
	if c.ModoCadastro(a) != "painel" {
		web.Error(w, 409, "cadastro_indisponivel", "O cadastro de certificado pelo painel está indisponível para este espaço.")
		return
	}
	var entrada struct {
		ConfirmarProducao bool `json:"confirmarProducao"`
		Prestador         struct {
			nacional.DadosA1
			Aliquota *int  `json:"aliquotaCentesimos"`
			Retido   *bool `json:"retido"`
		} `json:"prestador"`
		Arquivo []byte `json:"arquivo"`
		Senha   string `json:"senha"`
	}
	if !web.Decode(w, r, &entrada) {
		return
	}
	if entrada.ConfirmarProducao != c.ProducaoPainel(a) {
		web.Error(w, 409, "ambiente_alterado", "Confirme o ambiente autorizado para este espaço antes de cadastrar o emissor.")
		return
	}
	if entrada.Prestador.Aliquota == nil || entrada.Prestador.Retido == nil {
		web.Error(w, 400, "prestador_invalido", "Informe a alíquota e a retenção de ISS.")
		return
	}
	dados := entrada.Prestador.DadosA1
	dados.Aliquota = *entrada.Prestador.Aliquota
	dados.Retido = *entrada.Prestador.Retido
	b, err := c.Proteger(a, dados, entrada.Arquivo, entrada.Senha)
	clear(entrada.Arquivo)
	entrada.Senha = ""
	if err == nil {
		err = gravarEmissor(r.Context(), db, c, a, b, dados)
	}
	switch err {
	case nil:
		w.WriteHeader(http.StatusNoContent)
	case nacional.ErrDados:
		web.Error(w, 400, "prestador_invalido", "Confira o documento, o endereço, os códigos fiscais e a série da DPS.")
	case nacional.ErrArquivo:
		web.Error(w, 400, "a1_invalido", "Confira o arquivo A1, a senha e se a chave é RSA de pelo menos 2048 bits.")
	case nacional.ErrTitular:
		web.Error(w, 400, "titular_invalido", "O documento do certificado não corresponde ao prestador.")
	case nacional.ErrValidade:
		web.Error(w, 400, "validade_invalida", "O certificado está vencido ou ainda não está válido.")
	case nacional.ErrCadeia:
		web.Error(w, 400, "cadeia_invalida", "O servidor não reconheceu a cadeia do certificado. Confira se o arquivo inclui as intermediárias e solicite a verificação das raízes de confiança.")
	case errAtivo:
		web.Error(w, 409, "emissao_ativa", "Desative a emissão antes de trocar o certificado ou o prestador.")
	case errPendente:
		web.Error(w, 409, "notas_em_andamento", "Há notas em andamento. Mantenha o documento e a série originais.")
	default:
		falha(w, err)
	}
}
