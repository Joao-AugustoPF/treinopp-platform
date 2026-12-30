// Package servidor concentra a abertura do banco, a identidade e o ciclo de vida
// HTTP dos dois processos. Cada processo registra as próprias rotas e dependências.
package servidor

import (
	"context"
	"crypto/rsa"
	"database/sql"
	"errors"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	_ "github.com/jackc/pgx/v5/stdlib"
	"treinopp/backend/internal/acesso"
)

func publicKey(path string) (*rsa.PublicKey, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, errors.New("não foi possível ler a chave pública OIDC")
	}
	key, err := jwt.ParseRSAPublicKeyFromPEM(data)
	if err != nil || key.N.BitLen() < 2048 {
		return nil, errors.New("chave pública RSA OIDC inválida")
	}
	return key, nil
}

func Abrir(ctx context.Context) (*acesso.Verifier, *sql.DB, error) {
	names := []string{"DATABASE_URL", "OIDC_ISSUER", "OIDC_AUDIENCE", "OIDC_PUBLIC_KEY_FILE", "OIDC_JWKS_URL"}
	values := make([]string, len(names))
	count := 0
	for i, name := range names {
		values[i] = strings.TrimSpace(os.Getenv(name))
		if values[i] != "" {
			count++
		}
	}
	if count == 0 {
		return nil, nil, nil
	}
	if values[0] == "" || values[1] == "" || values[2] == "" || (values[3] == "") == (values[4] == "") {
		return nil, nil, errors.New("configure DATABASE_URL, OIDC_ISSUER, OIDC_AUDIENCE e exatamente um de OIDC_PUBLIC_KEY_FILE ou OIDC_JWKS_URL")
	}
	var verifier *acesso.Verifier
	if values[3] != "" {
		key, err := publicKey(values[3])
		if err != nil {
			return nil, nil, err
		}
		verifier = acesso.NewVerifier(key, values[1], values[2])
	} else {
		var err error
		verifier, err = acesso.NewJWKSVerifier(ctx, values[4], values[1], values[2])
		if err != nil {
			return nil, nil, errors.New("configuração ou chaves JWKS inválidas")
		}
	}
	db, err := sql.Open("pgx", values[0])
	if err != nil {
		return nil, nil, errors.New("configuração de banco inválida")
	}
	db.SetMaxOpenConns(10)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(30 * time.Minute)
	return verifier, db, nil
}
