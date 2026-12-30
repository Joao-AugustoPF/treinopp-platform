package whatsapp

import (
	"context"
	"database/sql"
	"errors"
	"strconv"

	"github.com/jackc/pgx/v5/pgconn"
)

func erroBanco(err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return errConflito
	}
	return err
}

func travarAcademia(ctx context.Context, tx *sql.Tx, academia int64) error {
	_, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('wa-academia:'||$1,0))`, strconv.FormatInt(academia, 10))
	return err
}

func (s *Servico) status(ctx context.Context, db *sql.DB, academia int64) (estadoCanal, error) {
	v := s.estadoInicial()
	var provedor, instancia, estado string
	err := db.QueryRowContext(ctx, `SELECT provedor,coalesce(waba_id,''),coalesce(phone_number_id,''),telefone,
        coalesce(evolution_instancia,''),coalesce(evolution_estado,'') FROM wa_canais WHERE academia_id=$1 AND ativo`, academia).
		Scan(&provedor, &v.WABA, &v.Numero, &v.Telefone, &instancia, &estado)
	if errors.Is(err, sql.ErrNoRows) {
		return v, nil
	}
	if err != nil {
		return v, err
	}
	v.Provedor = provedor
	if provedor == "evolution" {
		return s.sincronizarEvolution(ctx, db, academia, instancia, false)
	}
	v.Conectado = true
	return v, nil
}

func (s *Servico) conectar(ctx context.Context, db *sql.DB, academia int64, c configuracao) (estadoCanal, error) {
	tel, err := s.verificarNumero(ctx, c)
	if err != nil {
		return estadoCanal{}, err
	}
	enc, err := s.cifrar(academia, c.Numero, c.Token)
	if err != nil {
		return estadoCanal{}, err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return estadoCanal{}, err
	}
	defer tx.Rollback()
	if err = travarAcademia(ctx, tx, academia); err != nil {
		return estadoCanal{}, err
	}
	var evolution bool
	if err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_canais WHERE academia_id=$1 AND ativo AND provedor='evolution')`, academia).Scan(&evolution); err != nil {
		return estadoCanal{}, err
	}
	if evolution {
		return estadoCanal{}, errConflito
	}
	// A troca do número revoga a credencial anterior e preserva o histórico.
	if _, err = tx.ExecContext(ctx, `UPDATE wa_canais SET ativo=false,token_enc=NULL,atualizado_em=clock_timestamp()
        WHERE academia_id=$1 AND ativo AND phone_number_id<>$2`, academia, c.Numero); err != nil {
		return estadoCanal{}, err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO wa_canais(academia_id,waba_id,phone_number_id,telefone,token_enc)
        VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT (academia_id,phone_number_id) DO UPDATE SET waba_id=EXCLUDED.waba_id,
        telefone=EXCLUDED.telefone,token_enc=EXCLUDED.token_enc,ativo=true,atualizado_em=clock_timestamp()`,
		academia, c.WABA, c.Numero, tel, enc)
	if err != nil {
		return estadoCanal{}, erroBanco(err)
	}
	if err = tx.Commit(); err != nil {
		return estadoCanal{}, erroBanco(err)
	}
	v := s.estadoInicial()
	v.Provedor, v.Conectado, v.WABA, v.Numero, v.Telefone = "oficial", true, c.WABA, c.Numero, tel
	return v, nil
}

func (s *Servico) desconectar(ctx context.Context, db *sql.DB, academia int64) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = travarAcademia(ctx, tx, academia); err != nil {
		return err
	}
	var instancia string
	err = tx.QueryRowContext(ctx, `SELECT coalesce(evolution_instancia,'') FROM wa_canais WHERE academia_id=$1 AND ativo FOR UPDATE`, academia).Scan(&instancia)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE wa_canais SET ativo=false,token_enc=NULL,atualizado_em=clock_timestamp()
        ,evolution_estado=CASE WHEN provedor='evolution' THEN 'desconectado' ELSE NULL END
        WHERE academia_id=$1 AND ativo`, academia); err != nil {
		return err
	}
	// A revogação local precede o logout remoto, inclusive se a resposta se perder.
	if err = tx.Commit(); err != nil {
		return err
	}
	if nomeInstancia.MatchString(instancia) {
		return s.chamarEvolution(ctx, "DELETE", "/instance/logout/"+instancia, nil, nil)
	}
	return nil
}

type canal struct {
	id                  int64
	numero, telefone    string
	token               []byte
	provedor, instancia string
}

func canalAtivo(ctx context.Context, tx *sql.Tx, academia int64) (canal, error) {
	var c canal
	err := tx.QueryRowContext(ctx, `SELECT id,coalesce(phone_number_id,''),token_enc,provedor,coalesce(evolution_instancia,''),telefone FROM wa_canais
        WHERE academia_id=$1 AND ativo AND (provedor='oficial' OR evolution_estado='conectado') FOR SHARE`, academia).
		Scan(&c.id, &c.numero, &c.token, &c.provedor, &c.instancia, &c.telefone)
	if errors.Is(err, sql.ErrNoRows) {
		return c, errConflito
	}
	return c, err
}
