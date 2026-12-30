package acesso

import (
	"context"
	"crypto/rsa"
	"database/sql"
	"errors"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"treinopp/backend/internal/web"
)

var errToken = errors.New("token inválido")

type Verifier struct {
	key      *rsa.PublicKey
	jwks     *jwksCache
	issuer   string
	audience string
}

type accessClaims struct {
	jwt.RegisteredClaims
	Type  string `json:"typ"`
	AZP   string `json:"azp"`
	Nome  string `json:"name"`
	Email string `json:"email"`
}

type claimsKey struct{}

func NewVerifier(key *rsa.PublicKey, issuer, audience string) *Verifier {
	return &Verifier{key: key, issuer: issuer, audience: audience}
}

func (v *Verifier) verify(ctx context.Context, token string) (*accessClaims, error) {
	claims := new(accessClaims)
	parsed, err := jwt.ParseWithClaims(token, claims, func(t *jwt.Token) (any, error) {
		for _, header := range []string{"jku", "x5u", "jwk", "x5c", "crit", "b64"} {
			if _, exists := t.Header[header]; exists {
				return nil, errToken
			}
		}
		if v.jwks == nil {
			if t.Header["typ"] != "at+jwt" || v.key == nil {
				return nil, errToken
			}
			return v.key, nil
		}
		kid, ok := t.Header["kid"].(string)
		if t.Header["typ"] != "JWT" || !ok || kid == "" || len(kid) > 256 {
			return nil, errToken
		}
		return v.jwks.key(ctx, kid)
	}, jwt.WithValidMethods([]string{"RS256"}), jwt.WithExpirationRequired(),
		jwt.WithIssuer(v.issuer), jwt.WithAudience(v.audience))
	if err != nil || parsed == nil || !parsed.Valid || strings.TrimSpace(claims.Subject) == "" || strings.ContainsRune(claims.Subject, '\x00') {
		return nil, errToken
	}
	if v.jwks != nil && (claims.Type != "Bearer" || (claims.AZP != "treinopp-web" && claims.AZP != "treinopp-app")) {
		return nil, errToken
	}
	return claims, nil
}

func (v *Verifier) subject(token string) (string, error) {
	claims, err := v.verify(context.Background(), token)
	if err != nil {
		return "", err
	}
	return claims.Subject, nil
}

func (v *Verifier) Middleware(db *sql.DB, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		headers := r.Header.Values("Authorization")
		if len(headers) != 1 {
			web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
			return
		}
		parts := strings.Fields(headers[0])
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			web.Error(w, 401, "nao_autenticado", "Autenticação necessária.")
			return
		}
		claims, err := v.verify(r.Context(), parts[1])
		if err != nil {
			web.Error(w, 401, "nao_autenticado", "Token inválido.")
			return
		}
		var id int64
		err = db.QueryRowContext(r.Context(), "SELECT id FROM usuarios WHERE issuer=$1 AND subject=$2", v.issuer, claims.Subject).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			err = db.QueryRowContext(r.Context(), `INSERT INTO usuarios (issuer,subject) VALUES ($1,$2)
				ON CONFLICT (issuer,subject) DO UPDATE SET subject=EXCLUDED.subject RETURNING id`, v.issuer, claims.Subject).Scan(&id)
		}
		if err != nil {
			web.Error(w, 500, "erro_interno", "Erro interno.")
			return
		}
		ctx := context.WithValue(withUser(r.Context(), id), claimsKey{}, claims)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
