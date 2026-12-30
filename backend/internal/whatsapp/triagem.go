package whatsapp

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/triagem"
)

func codigoTriagem(versao int64, i int) string { return fmt.Sprintf("%d%c", versao, 'A'+i) }

func textoTriagem(f triagem.Ficha) string {
	if f.Estado == "recusada" {
		return "Triagem encerrada. Se preferir, peça o link à equipe."
	}
	if f.Estado == "concluida" {
		return "Ficha recebida. A equipe vai revisar suas respostas."
	}
	p := f.Proxima()
	if p == nil {
		return ""
	}
	var b strings.Builder
	fmt.Fprintf(&b, "*Triagem de treino*\n%s\n", p.Texto)
	for i, o := range p.Opcoes {
		fmt.Fprintf(&b, "\n%s · %s", codigoTriagem(f.Versao, i), o.Rotulo)
	}
	fmt.Fprintf(&b, "\n\nResponda só com o código (ex. %s). Para voltar ao atendimento, digite CANCELAR.", codigoTriagem(f.Versao, 0))
	return b.String()
}

// Revalida a referência da conversa e o consentimento sob o bloqueio do envio.
func validarEnvioTriagem(ctx context.Context, tx *sql.Tx, f *triagem.Ficha) error {
	var atual bool
	err := tx.QueryRowContext(ctx, `SELECT t.envio='pendente' AND t.versao=$3 AND t.expira_em>now() AND
 EXISTS(SELECT 1 FROM triagem_canais c WHERE c.academia_id=t.academia_id AND c.aluno_id=t.aluno_id
 AND c.conversa_id=t.conversa_id AND c.responsavel_id=t.autor_id)
 FROM triagens_treino t WHERE t.academia_id=$1 AND t.aluno_id=$2 FOR UPDATE`, f.Academia, f.Aluno, f.Versao).Scan(&atual)
	if err != nil {
		return err
	}
	if !atual {
		return errRecusado
	}
	return nil
}

func (s *Servico) ProcessarTriagens(ctx context.Context, db *sql.DB, inteligencia *ia.Servico) (int, error) {
	rows, err := db.QueryContext(ctx, `SELECT academia_id,aluno_id FROM triagens_treino
 WHERE envio='pendente' AND expira_em>now() ORDER BY atualizada_em LIMIT 25`)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	var fila [][2]int64
	for rows.Next() {
		var par [2]int64
		if err = rows.Scan(&par[0], &par[1]); err != nil {
			return 0, err
		}
		fila = append(fila, par)
	}
	if err = rows.Err(); err != nil {
		return 0, err
	}
	for i, par := range fila {
		f, err := triagem.Buscar(ctx, db, par[0], par[1])
		if err != nil {
			return i, err
		}
		if f.Envio != "pendente" || f.Estado == "expirada" {
			continue
		}
		if err = f.Complementar(ctx, db, inteligencia); err != nil {
			if errors.Is(err, triagem.ErrVersao) {
				continue
			}
			return i, err
		}
		chave := fmt.Sprintf("triagem:%d:%d", f.Aluno, f.Versao)
		m, err := s.enviarTextoReservado(ctx, db, f.Academia, f.Conversa, f.Autor, chave, textoTriagem(f), &f)
		// Outra instância pode estar entre a reserva e a confirmação do provedor.
		if err == nil && m.Estado == "reservada" && time.Since(m.Ocorrida) < 2*time.Minute {
			continue
		}
		status := "falha"
		if err == nil && (m.Estado == "enviada" || m.Estado == "entregue" || m.Estado == "lida") {
			status = "enviado"
		}
		if _, err = db.ExecContext(ctx, `UPDATE triagens_treino SET envio=$4 WHERE academia_id=$1 AND aluno_id=$2 AND versao=$3 AND envio='pendente'`, f.Academia, f.Aluno, f.Versao, status); err != nil {
			return i, err
		}
	}
	return len(fila), nil
}

func receberTriagem(ctx context.Context, tx *sql.Tx, academia, conversa, aluno int64, texto string) (bool, error) {
	var versao int64
	var autorizado bool
	err := tx.QueryRowContext(ctx, `SELECT versao,EXISTS(SELECT 1 FROM triagem_canais c WHERE c.academia_id=t.academia_id
 AND c.aluno_id=t.aluno_id AND c.conversa_id=t.conversa_id AND c.responsavel_id=t.autor_id)
 FROM triagens_treino t WHERE academia_id=$1 AND aluno_id=$2 AND conversa_id=$3
 AND estado='aberta' AND expira_em>now() AND envio IN ('pendente','enviado') FOR UPDATE`, academia, aluno, conversa).Scan(&versao, &autorizado)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	f, err := triagem.Buscar(ctx, tx, academia, aluno)
	if err != nil {
		return false, err
	}
	codigo := strings.ToUpper(strings.TrimSpace(texto))
	if codigo == "SAIR" || codigo == "PARAR" {
		return false, f.Cancelar(ctx, tx)
	}
	if !autorizado || codigo == "CANCELAR" {
		return true, f.Cancelar(ctx, tx)
	}
	// Não divulga na caixa uma resposta recebida enquanto o próximo envio está na fila.
	if f.Envio != "enviado" {
		return true, nil
	}
	p := f.Proxima()
	if p == nil {
		return true, errConflito
	}
	for i, op := range p.Opcoes {
		if codigo == codigoTriagem(versao, i) {
			return true, f.Responder(ctx, tx, p.ID, op.Valor, triagem.Selecao{})
		}
	}
	// Um código atrasado nunca responde a outra pergunta. Reapresenta as opções.
	_, err = tx.ExecContext(ctx, `UPDATE triagens_treino SET envio='pendente',versao=versao+1,atualizada_em=now()
 WHERE academia_id=$1 AND aluno_id=$2 AND versao=$3`, academia, aluno, versao)
	return true, err
}
