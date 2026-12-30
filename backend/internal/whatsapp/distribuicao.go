package whatsapp

import (
	"context"
	"database/sql"
	"errors"
)

func travarDistribuicaoWhatsApp(ctx context.Context, tx *sql.Tx, academia int64) error {
	_, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('wa-distribuicao:'||$1::bigint::text,0))`, academia)
	return err
}

type atendenteWhatsApp struct {
	UsuarioID   int64  `json:"usuarioId"`
	Nome        string `json:"nome"`
	TreinadorID *int64 `json:"treinadorId"`
	Disponivel  bool   `json:"disponivel"`
	Carga       int64  `json:"carga"`
}

// A configuração ausente acompanha o tipo do espaço.
func modoDistribuicao(ctx context.Context, tx *sql.Tx, academia int64) (string, error) {
	var modo string
	err := tx.QueryRowContext(ctx, `SELECT coalesce(d.modo,CASE WHEN a.tipo='personal' THEN 'treinador' ELSE 'manual' END)
        FROM academias a LEFT JOIN wa_distribuicao d ON d.academia_id=a.id WHERE a.id=$1`, academia).Scan(&modo)
	return modo, err
}

// Um treinador sem função de gestão só atende seu próprio aluno quando há vínculo com outro treinador.
const elegibilidadeWhatsApp = `(e.gestao OR a.treinador_id IS NULL OR e.treinador_id=a.treinador_id)`

func atendenteElegivel(ctx context.Context, tx *sql.Tx, academia int64, aluno *int64, usuario int64, exigirDisponivel bool) (bool, error) {
	var ok bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS(
        SELECT 1 FROM wa_equipe e
        LEFT JOIN alunos a ON a.academia_id=e.academia_id AND a.id=$2
        LEFT JOIN wa_atendentes d ON d.academia_id=e.academia_id AND d.usuario_id=e.usuario_id
        WHERE e.academia_id=$1 AND e.usuario_id=$3 AND `+elegibilidadeWhatsApp+`
        AND (NOT $4::boolean OR coalesce(d.disponivel,true)))`, academia, aluno, usuario, exigirDisponivel).Scan(&ok)
	return ok, err
}

// O cadastro e o vínculo não podem ser desativados durante a atribuição.
func travarAtendenteWhatsApp(ctx context.Context, tx *sql.Tx, academia int64, aluno *int64, usuario int64) (bool, error) {
	var treinador sql.NullInt64
	err := tx.QueryRowContext(ctx, `SELECT treinador_id FROM wa_equipe WHERE academia_id=$1 AND usuario_id=$2`,
		academia, usuario).Scan(&treinador)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	// O fluxo de convites bloqueia o treinador antes do vínculo.
	if treinador.Valid {
		var id int64
		err = tx.QueryRowContext(ctx, `SELECT id FROM treinadores WHERE academia_id=$1 AND id=$2
            AND usuario_id=$3 AND status='ativo' FOR SHARE`, academia, treinador.Int64, usuario).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			return false, nil
		}
		if err != nil {
			return false, err
		}
	}
	var ativo bool
	err = tx.QueryRowContext(ctx, `SELECT ativo FROM vinculos WHERE academia_id=$1 AND usuario_id=$2 FOR SHARE`,
		academia, usuario).Scan(&ativo)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && !ativo) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return atendenteElegivel(ctx, tx, academia, aluno, usuario, true)
}

func registrarAtribuicao(ctx context.Context, tx *sql.Tx, academia, usuario int64) error {
	_, err := tx.ExecContext(ctx, `INSERT INTO wa_atendentes(academia_id,usuario_id,ultimo_atendimento)
        VALUES ($1,$2, greatest(clock_timestamp(),coalesce((SELECT max(ultimo_atendimento) + interval '1 microsecond'
            FROM wa_atendentes WHERE academia_id=$1),clock_timestamp())))
        ON CONFLICT (academia_id,usuario_id) DO UPDATE SET ultimo_atendimento=EXCLUDED.ultimo_atendimento`, academia, usuario)
	return err
}

// Chamado com o bloqueio da academia. Carga e último atendimento determinam a ordem sob o mesmo bloqueio.
func escolherAtendente(ctx context.Context, tx *sql.Tx, academia int64, aluno *int64) (*int64, error) {
	modo, err := modoDistribuicao(ctx, tx, academia)
	if err != nil || modo == "manual" {
		return nil, err
	}
	for {
		var usuario int64
		err = tx.QueryRowContext(ctx, `SELECT e.usuario_id FROM wa_equipe e
        JOIN academias g ON g.id=e.academia_id
        LEFT JOIN alunos a ON a.academia_id=e.academia_id AND a.id=$2
        LEFT JOIN wa_atendentes d ON d.academia_id=e.academia_id AND d.usuario_id=e.usuario_id
        LEFT JOIN LATERAL (SELECT count(*) AS carga FROM wa_conversas c
            WHERE c.academia_id=e.academia_id AND c.responsavel_id=e.usuario_id AND c.estado='aberta') carga ON true
        WHERE e.academia_id=$1 AND coalesce(d.disponivel,true) AND `+elegibilidadeWhatsApp+`
        ORDER BY CASE WHEN $3='treinador' AND e.treinador_id IS NOT NULL
            AND e.treinador_id=coalesce(a.treinador_id,CASE WHEN g.tipo='personal' THEN g.titular_treinador_id END)
            THEN 0 ELSE 1 END, carga.carga, d.ultimo_atendimento NULLS FIRST, e.usuario_id LIMIT 1`,
			academia, aluno, modo).Scan(&usuario)
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		if err != nil {
			return nil, err
		}
		ok, err := travarAtendenteWhatsApp(ctx, tx, academia, aluno, usuario)
		if err != nil {
			return nil, err
		}
		if !ok {
			// Uma alteração concorrente pode ter invalidado o candidato escolhido.
			continue
		}
		if err = registrarAtribuicao(ctx, tx, academia, usuario); err != nil {
			return nil, err
		}
		return &usuario, nil
	}
}

// Preserva uma atribuição válida enquanto a conversa estiver aberta.
func atribuirConversa(ctx context.Context, tx *sql.Tx, academia, conversa int64, aluno, atual *int64, reabrir bool) error {
	if atual != nil && !reabrir {
		valido, err := atendenteElegivel(ctx, tx, academia, aluno, *atual, false)
		if err != nil || valido {
			return err
		}
	}
	if atual != nil && reabrir {
		modo, err := modoDistribuicao(ctx, tx, academia)
		if err != nil {
			return err
		}
		if modo == "manual" {
			disponivel, err := travarAtendenteWhatsApp(ctx, tx, academia, aluno, *atual)
			if err != nil || disponivel {
				return err
			}
		}
	}
	escolhido, err := escolherAtendente(ctx, tx, academia, aluno)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `UPDATE wa_conversas SET responsavel_id=$3 WHERE academia_id=$1 AND id=$2`, academia, conversa, escolhido)
	return err
}
