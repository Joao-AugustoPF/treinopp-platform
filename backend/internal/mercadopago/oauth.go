package mercadopago

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"net/url"
	"strconv"
	"strings"
	"time"
)

type tokenResposta struct {
	Access   string        `json:"access_token"`
	Refresh  string        `json:"refresh_token"`
	Tipo     string        `json:"token_type"`
	Vendedor identificador `json:"user_id"`
	Expira   int64         `json:"expires_in"`
	Live     *bool         `json:"live_mode"`
}

func (s *Service) token(ctx context.Context, params map[string]string) (tokenResposta, error) {
	params["client_id"], params["client_secret"] = s.config.ClientID, s.config.ClientSecret
	var t tokenResposta
	if err := s.chamar(ctx, "POST", "/oauth/token", "", params, &t, nil); err != nil {
		return t, err
	}
	if !numeroID(string(t.Vendedor)) || !credencial(t.Access) || !credencial(t.Refresh) ||
		!strings.EqualFold(t.Tipo, "bearer") || t.Expira <= 0 || t.Expira > 366*24*3600 ||
		(t.Live != nil && *t.Live != (s.config.Mode == "live")) {
		return t, errIndisponivel
	}
	return t, nil
}

func credencial(s string) bool {
	return len(s) >= 8 && len(s) <= 4096 && !strings.ContainsAny(s, " \t\r\n\x00")
}

func hashEstado(state string) []byte {
	h := sha256.Sum256([]byte(state))
	return h[:]
}

func (s *Service) autorizar(ctx context.Context, db *sql.DB, academia, usuario int64) (any, error) {
	if !s.disponivel() {
		return nil, errIndisponivel
	}
	state, err := aleatorio()
	if err != nil {
		return nil, err
	}
	verificador, err := aleatorio()
	if err != nil {
		return nil, err
	}
	hash := hashEstado(state)
	enc, err := s.cifrar(academia, "estado:"+hex.EncodeToString(hash), verificador)
	if err != nil {
		return nil, err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if err = lockAcademia(ctx, tx, academia); err != nil {
		return nil, err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO mp_estados(hash,academia_id,usuario_id,verificador_enc,modo,expira_em)
		VALUES ($1,$2,$3,$4,$5,clock_timestamp()+interval '10 minutes')`, hash, academia, usuario, enc, s.config.Mode)
	if err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	challenge := sha256.Sum256([]byte(verificador))
	q := url.Values{"client_id": {s.config.ClientID}, "response_type": {"code"}, "platform_id": {"mp"},
		"redirect_uri": {s.config.PanelOrigin + "/api/mercadopago/callback/"}, "state": {state},
		"code_challenge": {base64.RawURLEncoding.EncodeToString(challenge[:])}, "code_challenge_method": {"S256"}}
	return struct {
		URL string `json:"url"`
	}{"https://auth.mercadopago.com/authorization?" + q.Encode()}, nil
}

func lockAcademia(ctx context.Context, tx *sql.Tx, academia int64) error {
	_, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('mp-academia:'||$1,0))`, strconv.FormatInt(academia, 10))
	return err
}

func (s *Service) conectar(ctx context.Context, db *sql.DB, academia, usuario int64, code, state string) error {
	if !s.disponivel() {
		return errIndisponivel
	}
	if len(code) < 1 || len(code) > 1024 || strings.ContainsAny(code, " \t\r\n\x00") || len(state) != 43 {
		return errDados
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = lockAcademia(ctx, tx, academia); err != nil {
		return err
	}
	hash := hashEstado(state)
	var enc []byte
	err = tx.QueryRowContext(ctx, `UPDATE mp_estados SET usado_em=clock_timestamp()
		WHERE hash=$1 AND academia_id=$2 AND usuario_id=$3 AND modo=$4 AND usado_em IS NULL
		AND expira_em>clock_timestamp() RETURNING verificador_enc`, hash, academia, usuario, s.config.Mode).Scan(&enc)
	if errors.Is(err, sql.ErrNoRows) {
		return errConflito
	}
	if err != nil {
		return err
	}
	// Mesmo se a troca falhar, o estado não pode ser reutilizado.
	concluir := func(causa error) error {
		if err := tx.Commit(); err != nil {
			return err
		}
		return causa
	}
	verificador, err := s.decifrar(academia, "estado:"+hex.EncodeToString(hash), enc)
	if err != nil {
		return concluir(err)
	}
	t, err := s.token(ctx, map[string]string{"grant_type": "authorization_code", "code": code,
		"code_verifier": verificador, "redirect_uri": s.config.PanelOrigin + "/api/mercadopago/callback/"})
	if err != nil {
		return concluir(err)
	}
	vendedor := string(t.Vendedor)
	if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('mp-vendedor:'||$1||':'||$2,0))`, s.config.Mode, vendedor); err != nil {
		return err
	}
	var outro bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM mp_conexoes WHERE vendedor_id=$1 AND academia_id<>$2 AND modo=$3)
		OR EXISTS(SELECT 1 FROM mp_checkouts WHERE academia_id=$2 AND modo=$3 AND vendedor_id<>$1)
		OR EXISTS(SELECT 1 FROM mp_recorrencias WHERE academia_id=$2 AND modo=$3 AND vendedor_id<>$1)`, vendedor, academia, s.config.Mode).Scan(&outro)
	if err != nil {
		return err
	}
	if outro {
		return concluir(errConflito)
	}
	access, err := s.cifrar(academia, "access:"+vendedor, t.Access)
	if err != nil {
		return concluir(err)
	}
	refresh, err := s.cifrar(academia, "refresh:"+vendedor, t.Refresh)
	if err != nil {
		return concluir(err)
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO mp_conexoes(academia_id,vendedor_id,modo,access_enc,refresh_enc,expira_em)
		VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (academia_id,modo) DO UPDATE SET vendedor_id=EXCLUDED.vendedor_id,
		modo=EXCLUDED.modo,access_enc=EXCLUDED.access_enc,refresh_enc=EXCLUDED.refresh_enc,expira_em=EXCLUDED.expira_em,
		conectado_em=clock_timestamp(),desconectado_em=NULL`, academia, vendedor, s.config.Mode, access, refresh, time.Now().Add(time.Duration(t.Expira)*time.Second))
	if err != nil {
		return err
	}
	return concluir(nil)
}

func (s *Service) desconectar(ctx context.Context, db *sql.DB, academia int64) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = lockAcademia(ctx, tx, academia); err != nil {
		return err
	}
	var aberta bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM mp_recorrencias
		WHERE academia_id=$1 AND modo=$2 AND situacao<>'cancelada')`, academia, s.config.Mode).Scan(&aberta)
	if err != nil {
		return err
	}
	if aberta {
		return errConflito
	}
	if _, err = tx.ExecContext(ctx, `UPDATE mp_estados SET usado_em=clock_timestamp() WHERE academia_id=$1 AND modo=$2 AND usado_em IS NULL`, academia, s.config.Mode); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE mp_conexoes SET access_enc=NULL,refresh_enc=NULL,expira_em=NULL,
		desconectado_em=clock_timestamp() WHERE academia_id=$1 AND modo=$2 AND desconectado_em IS NULL`, academia, s.config.Mode); err != nil {
		return err
	}
	return tx.Commit()
}

// O bloqueio da conexão serializa a rotação de refresh tokens entre instâncias.
func (s *Service) accessToken(ctx context.Context, db *sql.DB, academia int64, vendedor string) (string, error) {
	if !s.disponivel() {
		return "", errIndisponivel
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	var seller, modo string
	var access, refresh []byte
	var expira time.Time
	err = tx.QueryRowContext(ctx, `SELECT vendedor_id,modo,access_enc,refresh_enc,expira_em FROM mp_conexoes
		WHERE academia_id=$1 AND modo=$2 AND desconectado_em IS NULL FOR UPDATE`, academia, s.config.Mode).Scan(&seller, &modo, &access, &refresh, &expira)
	if errors.Is(err, sql.ErrNoRows) {
		return "", errConflito
	}
	if err != nil {
		return "", err
	}
	if (vendedor != "" && seller != vendedor) || modo != s.config.Mode {
		return "", errConflito
	}
	if time.Until(expira) > time.Minute {
		token, err := s.decifrar(academia, "access:"+seller, access)
		if err != nil {
			return "", err
		}
		return token, tx.Commit()
	}
	old, err := s.decifrar(academia, "refresh:"+seller, refresh)
	if err != nil {
		return "", err
	}
	t, err := s.token(ctx, map[string]string{"grant_type": "refresh_token", "refresh_token": old})
	if err != nil || string(t.Vendedor) != seller {
		return "", errIndisponivel
	}
	access, err = s.cifrar(academia, "access:"+seller, t.Access)
	if err != nil {
		return "", err
	}
	refresh, err = s.cifrar(academia, "refresh:"+seller, t.Refresh)
	if err != nil {
		return "", err
	}
	_, err = tx.ExecContext(ctx, `UPDATE mp_conexoes SET access_enc=$3,refresh_enc=$4,expira_em=$5 WHERE academia_id=$1 AND modo=$2`,
		academia, s.config.Mode, access, refresh, time.Now().Add(time.Duration(t.Expira)*time.Second))
	if err != nil {
		return "", err
	}
	if err = tx.Commit(); err != nil {
		return "", err
	}
	return t.Access, nil
}

func (s *Service) status(ctx context.Context, db *sql.DB, academia int64) (any, error) {
	var conectado bool
	if s.disponivel() {
		err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM mp_conexoes WHERE academia_id=$1
			AND desconectado_em IS NULL AND modo=$2)`, academia, s.config.Mode).Scan(&conectado)
		if err != nil {
			return nil, err
		}
	}
	return struct {
		Disponivel bool `json:"disponivel"`
		Conectado  bool `json:"conectado"`
	}{s.disponivel(), conectado}, nil
}
