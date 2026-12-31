package acesso

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type identityConnector struct{}
type identityDriver struct{}
type identityConn struct{}
type identityRows struct {
	columns []string
	values  [][]driver.Value
}

func (identityConnector) Connect(context.Context) (driver.Conn, error) { return identityConn{}, nil }
func (identityConnector) Driver() driver.Driver                        { return identityDriver{} }
func (identityDriver) Open(string) (driver.Conn, error)                { return identityConn{}, nil }
func (identityConn) Prepare(string) (driver.Stmt, error)               { return nil, driver.ErrSkip }
func (identityConn) Close() error                                      { return nil }
func (identityConn) Begin() (driver.Tx, error)                         { return nil, driver.ErrSkip }
func (identityConn) QueryContext(_ context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	switch {
	case strings.Contains(query, "FROM usuarios"):
		if len(args) != 2 || args[0].Value != "issuer" || args[1].Value != "subject" {
			return nil, driver.ErrSkip
		}
		return &identityRows{[]string{"id"}, [][]driver.Value{{int64(42)}}}, nil
	case strings.Contains(query, "JOIN alunos al"):
		if len(args) != 1 || args[0].Value != int64(42) {
			return nil, driver.ErrSkip
		}
		return &identityRows{[]string{"id", "nome", "tipo", "papel", "aluno", "treinador"}, [][]driver.Value{
			{int64(1), "Academia A", "academia", "aluno", int64(11), nil},
			{int64(2), "Academia B", "personal", "treinador", nil, int64(22)},
			{int64(2), "Academia B", "personal", "recepcao", nil, int64(22)},
		}}, nil
	case strings.Contains(query, "FROM liberacoes_espacos"):
		if len(args) != 1 || args[0].Value != int64(42) {
			return nil, driver.ErrSkip
		}
		return &identityRows{[]string{"academia", "personal"}, [][]driver.Value{{false, true}}}, nil
	case strings.Contains(query, "SELECT p.papel FROM vinculos"):
		return &identityRows{[]string{"papel"}, [][]driver.Value{{"admin"}}}, nil
	}
	return nil, driver.ErrSkip
}
func (r *identityRows) Columns() []string { return r.columns }
func (*identityRows) Close() error        { return nil }
func (r *identityRows) Next(dest []driver.Value) error {
	if len(r.values) == 0 {
		return io.EOF
	}
	copy(dest, r.values[0])
	r.values = r.values[1:]
	return nil
}

func TestMeUsesVerifiedIdentityAndDatabaseRoles(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	db := sql.OpenDB(identityConnector{})
	defer db.Close()
	mux := http.NewServeMux()
	Register(mux, db)
	claims := accessClaims{RegisteredClaims: jwt.RegisteredClaims{
		Issuer: "issuer", Audience: jwt.ClaimStrings{"audience"}, Subject: "subject",
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
	}, Nome: "Nome Verificado", Email: "aluno@example.test", Type: "admin"}
	token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	token.Header["typ"] = "at+jwt"
	signed, err := token.SignedString(key)
	if err != nil {
		t.Fatal(err)
	}
	handler := NewVerifier(&key.PublicKey, "issuer", "audience").Middleware(db, mux)
	req := httptest.NewRequest("GET", "/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+signed)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	var response struct {
		ID         int64     `json:"id"`
		Nome       string    `json:"nome"`
		Email      string    `json:"email"`
		Vinculos   []vinculo `json:"vinculos"`
		Liberacoes []string  `json:"liberacoes"`
	}
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &response) != nil {
		t.Fatalf("resposta /me: %d %s", rec.Code, rec.Body.String())
	}
	if response.ID != 42 || response.Nome != claims.Nome || response.Email != claims.Email ||
		len(response.Liberacoes) != 1 || response.Liberacoes[0] != "personal" ||
		len(response.Vinculos) != 2 || response.Vinculos[0].Tipo != "academia" || response.Vinculos[1].Tipo != "personal" ||
		response.Vinculos[0].AlunoID == nil || *response.Vinculos[0].AlunoID != 11 ||
		response.Vinculos[0].TreinadorID != nil || response.Vinculos[1].TreinadorID == nil ||
		*response.Vinculos[1].TreinadorID != 22 || response.Vinculos[1].AlunoID != nil ||
		strings.Join(response.Vinculos[1].Papeis, ",") != "treinador,recepcao" {
		t.Fatalf("identidade ou vínculos incorretos: %+v", response)
	}
	req = httptest.NewRequest("DELETE", "/v1/academias/1/vinculos/42", nil)
	req.Header.Set("Authorization", "Bearer "+signed)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != 403 || strings.Contains(rec.Body.String(), signed) {
		t.Fatalf("autorrevogação ou erro inseguro: %d", rec.Code)
	}
}

func TestTokenValidation(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	other, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	v := NewVerifier(&key.PublicKey, "issuer", "audience")
	for _, tc := range []struct {
		name, typ, issuer, audience, subject string
		exp                                  time.Time
		key                                  *rsa.PrivateKey
		valid                                bool
	}{
		{"válido", "at+jwt", "issuer", "audience", "subject", time.Now().Add(time.Hour), key, true},
		{"expirado", "at+jwt", "issuer", "audience", "subject", time.Now().Add(-time.Hour), key, false},
		{"assinatura", "at+jwt", "issuer", "audience", "subject", time.Now().Add(time.Hour), other, false},
		{"audiência", "at+jwt", "issuer", "outra", "subject", time.Now().Add(time.Hour), key, false},
		{"emissor", "at+jwt", "outro", "audience", "subject", time.Now().Add(time.Hour), key, false},
		{"tipo", "JWT", "issuer", "audience", "subject", time.Now().Add(time.Hour), key, false},
		{"subject", "at+jwt", "issuer", "audience", "", time.Now().Add(time.Hour), key, false},
		{"subject NUL", "at+jwt", "issuer", "audience", "a\x00b", time.Now().Add(time.Hour), key, false},
		{"sem expiração", "at+jwt", "issuer", "audience", "subject", time.Time{}, key, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			claims := jwt.RegisteredClaims{Issuer: tc.issuer, Audience: jwt.ClaimStrings{tc.audience}, Subject: tc.subject}
			if !tc.exp.IsZero() {
				claims.ExpiresAt = jwt.NewNumericDate(tc.exp)
			}
			token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
			token.Header["typ"] = tc.typ
			signed, err := token.SignedString(tc.key)
			if err != nil {
				t.Fatal(err)
			}
			_, err = v.subject(signed)
			if (err == nil) != tc.valid {
				t.Fatalf("validação = %v", err)
			}
			if tc.valid {
				req := httptest.NewRequest("GET", "/v1/me", nil)
				req.Header.Add("Authorization", "Bearer "+signed)
				req.Header.Add("Authorization", "Bearer "+signed)
				rec := httptest.NewRecorder()
				v.Middleware(nil, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
					t.Fatal("cabeçalhos duplicados chegaram ao handler")
				})).ServeHTTP(rec, req)
				if rec.Code != 401 {
					t.Fatalf("status = %d", rec.Code)
				}
			}
		})
	}
}

func TestMissingTokenAndAccess(t *testing.T) {
	v := NewVerifier(nil, "issuer", "audience")
	for _, header := range []string{"", "Basic abc", "Bearer", "Bearer inválido"} {
		req := httptest.NewRequest("GET", "/v1/me", nil)
		req.Header.Set("Authorization", header)
		rec := httptest.NewRecorder()
		v.Middleware(nil, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
			t.Fatal("requisição sem identidade chegou ao handler")
		})).ServeHTTP(rec, req)
		if rec.Code != 401 {
			t.Fatalf("status = %d", rec.Code)
		}
	}
	rec := httptest.NewRecorder()
	_, _, ok := Require(rec, httptest.NewRequest("GET", "/", nil), nil, "admin")
	if ok || rec.Code != 401 {
		t.Fatalf("acesso sem identidade: %d", rec.Code)
	}
}
