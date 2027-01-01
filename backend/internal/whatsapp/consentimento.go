package whatsapp

import (
	"context"
	"database/sql"
	"strings"
	"time"
	"unicode/utf8"
)

type entradaConsentimentoAutomacao struct {
	Autorizado  *bool  `json:"autorizado"`
	Comprovante string `json:"comprovante"`
	Canal       string `json:"canal"`
	Telefone    string `json:"telefone"`
}

type consentimentoAutomacao struct {
	AlunoID      int64      `json:"alunoId"`
	Autorizado   bool       `json:"autorizado"`
	Comprovante  *string    `json:"comprovante"`
	Canal        *string    `json:"canal"`
	Telefone     *string    `json:"telefone"`
	RegistradoEm *time.Time `json:"registradoEm"`
	AutorID      *int64     `json:"autorId"`
}

func (e entradaConsentimentoAutomacao) valida() bool {
	canal := e.Canal == "presencial" || e.Canal == "site" || e.Canal == "aplicativo" || e.Canal == "whatsapp" || e.Canal == "outro"
	return e.Autorizado != nil && canal && telefoneE164.MatchString(e.Telefone) &&
		strings.TrimSpace(e.Comprovante) != "" && utf8.RuneCountInString(e.Comprovante) <= 500 && !strings.ContainsRune(e.Comprovante, 0)
}

type consultaConsentimentoAutomacao interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

func lerConsentimentoAutomacao(ctx context.Context, db consultaConsentimentoAutomacao, academia, aluno int64) (consentimentoAutomacao, error) {
	var c consentimentoAutomacao
	err := db.QueryRowContext(ctx, `SELECT a.id,
        coalesce(c.autorizado AND EXISTS(SELECT 1 FROM wa_contatos t WHERE t.academia_id=a.academia_id
            AND t.aluno_id=a.id AND t.telefone=c.telefone)
            AND NOT EXISTS(SELECT 1 FROM wa_opt_out o WHERE o.academia_id=a.academia_id AND o.telefone=c.telefone),false),
        c.comprovante,c.canal,c.telefone,c.registrado_em,c.autor_id
        FROM alunos a LEFT JOIN LATERAL (
          SELECT autorizado,comprovante,canal,telefone,registrado_em,autor_id FROM wa_consentimentos
          WHERE academia_id=a.academia_id AND aluno_id=a.id ORDER BY id DESC LIMIT 1
        ) c ON true WHERE a.academia_id=$1 AND a.id=$2`, academia, aluno).
		Scan(&c.AlunoID, &c.Autorizado, &c.Comprovante, &c.Canal, &c.Telefone, &c.RegistradoEm, &c.AutorID)
	return c, err
}

func travarContatoAutomacao(ctx context.Context, tx *sql.Tx, academia int64, telefone string) error {
	_, err := tx.ExecContext(ctx, `SELECT wa_travar_contato($1,$2)`, academia, telefone)
	return err
}

func gravarConsentimentoAutomacao(ctx context.Context, db *sql.DB, academia, aluno, autor int64, e entradaConsentimentoAutomacao) (consentimentoAutomacao, error) {
	if !e.valida() {
		return consentimentoAutomacao{}, errDados
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return consentimentoAutomacao{}, err
	}
	defer tx.Rollback()
	if err = travarContatoAutomacao(ctx, tx, academia, e.Telefone); err != nil {
		return consentimentoAutomacao{}, err
	}
	var telefone string
	err = tx.QueryRowContext(ctx, `SELECT telefone FROM alunos WHERE academia_id=$1 AND id=$2 FOR NO KEY UPDATE`, academia, aluno).Scan(&telefone)
	if err != nil {
		return consentimentoAutomacao{}, err
	}
	// A view aplica a normalização e exclui telefones ambíguos e vínculos inativos.
	var unico bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_contatos WHERE academia_id=$1 AND aluno_id=$2 AND telefone=$3)`, academia, aluno, e.Telefone).Scan(&unico)
	if err != nil {
		return consentimentoAutomacao{}, err
	}
	if !unico && (*e.Autorizado || normalizarTelefone(telefone) != e.Telefone) {
		return consentimentoAutomacao{}, errConflito
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO wa_consentimentos(academia_id,aluno_id,telefone,autorizado,comprovante,canal,autor_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`, academia, aluno, e.Telefone, *e.Autorizado, strings.TrimSpace(e.Comprovante), e.Canal, autor)
	if err != nil {
		return consentimentoAutomacao{}, err
	}
	if *e.Autorizado {
		// Somente uma nova autorização explícita retira o bloqueio de todos os canais.
		_, err = tx.ExecContext(ctx, `DELETE FROM wa_opt_out WHERE academia_id=$1 AND telefone=$2`, academia, e.Telefone)
		if err != nil {
			return consentimentoAutomacao{}, err
		}
	} else if _, err = tx.ExecContext(ctx, "DELETE FROM wa_memorias WHERE academia_id=$1 AND aluno_id=$2", academia, aluno); err != nil {
		return consentimentoAutomacao{}, err
	}
	c, err := lerConsentimentoAutomacao(ctx, tx, academia, aluno)
	if err != nil {
		return consentimentoAutomacao{}, err
	}
	if err = tx.Commit(); err != nil {
		return consentimentoAutomacao{}, err
	}
	return c, nil
}
