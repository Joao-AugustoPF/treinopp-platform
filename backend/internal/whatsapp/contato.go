package whatsapp

import (
	"context"
	"database/sql"
)

// Uma entrada e uma automação para o mesmo número devem decidir sobre o
// vínculo e a conversa na mesma ordem. O chamador já bloqueou a distribuição.
func conversaDoContato(ctx context.Context, tx *sql.Tx, academia, canal int64, telefone string, aluno sql.NullInt64) (int64, error) {
	_, err := tx.ExecContext(ctx, `UPDATE wa_conversas SET
   estado='encerrada', encerrada_em=coalesce(encerrada_em,clock_timestamp()),
   substituida_em=clock_timestamp(),responsavel_id=NULL
   WHERE academia_id=$1 AND canal_id=$2 AND telefone=$3 AND substituida_em IS NULL
   AND aluno_id IS DISTINCT FROM $4::bigint`, academia, canal, telefone, aluno)
	if err != nil {
		return 0, err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO wa_conversas(academia_id,canal_id,telefone,aluno_id)
   VALUES ($1,$2,$3,$4) ON CONFLICT (academia_id,canal_id,telefone) WHERE substituida_em IS NULL DO NOTHING`, academia, canal, telefone, aluno)
	if err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRowContext(ctx, `SELECT id FROM wa_conversas
   WHERE academia_id=$1 AND canal_id=$2 AND telefone=$3 AND substituida_em IS NULL
   AND aluno_id IS NOT DISTINCT FROM $4::bigint FOR UPDATE`, academia, canal, telefone, aluno).Scan(&id)
	return id, err
}
