package acesso

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	jose "github.com/go-jose/go-jose/v4"
	"github.com/golang-jwt/jwt/v5"
)

func jwksDocument(t *testing.T, keys ...jose.JSONWebKey) string {
	t.Helper()
	body, err := json.Marshal(jose.JSONWebKeySet{Keys: keys})
	if err != nil {
		t.Fatal(err)
	}
	return string(body)
}

func TestJWKSAccessTokens(t *testing.T) {
	first, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	second, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	var document atomic.Value
	document.Store(jwksDocument(t, jose.JSONWebKey{Key: &first.PublicKey, KeyID: "primeira", Use: "sig", Algorithm: "RS256"}))
	var requests atomic.Int64
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		_, _ = w.Write([]byte(document.Load().(string)))
	}))
	defer server.Close()
	issuer := server.URL + "/realms/treinopp"
	verifier, err := NewJWKSVerifier(context.Background(), server.URL+"/certs", issuer, "treinopp-api")
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, header, kind, azp, issuer, audience, subject, kid string
		exp                                                     bool
		valid                                                   bool
	}{
		{"web", "JWT", "Bearer", "treinopp-web", issuer, "treinopp-api", "usuario", "primeira", true, true},
		{"app", "JWT", "Bearer", "treinopp-app", issuer, "treinopp-api", "usuario", "primeira", true, true},
		{"id token", "JWT", "ID", "treinopp-web", issuer, "treinopp-api", "usuario", "primeira", true, false},
		{"header errado", "at+jwt", "Bearer", "treinopp-web", issuer, "treinopp-api", "usuario", "primeira", true, false},
		{"azp errado", "JWT", "Bearer", "outro", issuer, "treinopp-api", "usuario", "primeira", true, false},
		{"emissor errado", "JWT", "Bearer", "treinopp-web", "outro", "treinopp-api", "usuario", "primeira", true, false},
		{"audiência errada", "JWT", "Bearer", "treinopp-web", issuer, "outro", "usuario", "primeira", true, false},
		{"subject vazio", "JWT", "Bearer", "treinopp-web", issuer, "treinopp-api", "", "primeira", true, false},
		{"sem expiração", "JWT", "Bearer", "treinopp-web", issuer, "treinopp-api", "usuario", "primeira", false, false},
		{"sem kid", "JWT", "Bearer", "treinopp-web", issuer, "treinopp-api", "usuario", "", true, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			claims := accessClaims{RegisteredClaims: jwt.RegisteredClaims{
				Issuer: tc.issuer, Audience: jwt.ClaimStrings{tc.audience}, Subject: tc.subject,
			}, Type: tc.kind, AZP: tc.azp, Nome: "Nome", Email: "email@example.test"}
			if tc.exp {
				claims.ExpiresAt = jwt.NewNumericDate(time.Now().Add(time.Hour))
			}
			token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
			token.Header["typ"] = tc.header
			token.Header["kid"] = tc.kid
			signed, err := token.SignedString(first)
			if err != nil {
				t.Fatal(err)
			}
			got, err := verifier.verify(context.Background(), signed)
			if (err == nil) != tc.valid {
				t.Fatalf("validação = %v", err)
			}
			if tc.valid && (got.Nome != "Nome" || got.Email != "email@example.test") {
				t.Fatal("claims verificadas ausentes")
			}
		})
	}
	claims := accessClaims{RegisteredClaims: jwt.RegisteredClaims{
		Issuer: issuer, Audience: jwt.ClaimStrings{"treinopp-api"}, Subject: "usuario",
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
	}, Type: "Bearer", AZP: "treinopp-web"}
	token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	token.Header["typ"], token.Header["kid"] = "JWT", "segunda"
	signed, err := token.SignedString(second)
	if err != nil {
		t.Fatal(err)
	}
	document.Store(jwksDocument(t, jose.JSONWebKey{Key: &second.PublicKey, KeyID: "segunda", Use: "sig", Algorithm: "RS256"}))
	if _, err := verifier.verify(context.Background(), signed); err != nil || requests.Load() != 2 {
		t.Fatalf("rotação: %v, consultas %d", err, requests.Load())
	}
	for _, tc := range []struct {
		name  string
		token *jwt.Token
		key   any
	}{
		{"assinatura", jwt.NewWithClaims(jwt.SigningMethodRS256, claims), first},
		{"expirado", jwt.NewWithClaims(jwt.SigningMethodRS256, accessClaims{
			RegisteredClaims: jwt.RegisteredClaims{Issuer: issuer, Audience: jwt.ClaimStrings{"treinopp-api"},
				Subject: "usuario", ExpiresAt: jwt.NewNumericDate(time.Now().Add(-time.Minute))},
			Type: "Bearer", AZP: "treinopp-web",
		}), second},
		{"algoritmo", jwt.NewWithClaims(jwt.SigningMethodHS256, claims), []byte("segredo-de-teste")},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tc.token.Header["typ"], tc.token.Header["kid"] = "JWT", "segunda"
			value, err := tc.token.SignedString(tc.key)
			if err != nil {
				t.Fatal(err)
			}
			if _, err := verifier.verify(context.Background(), value); err == nil {
				t.Fatal("token inválido aceito")
			}
		})
	}
	token.Header["jku"] = server.URL + "/atacante"
	signed, err = token.SignedString(second)
	if err != nil {
		t.Fatal(err)
	}
	rec := httptest.NewRecorder()
	req := httptest.NewRequest("GET", "/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+signed)
	verifier.Middleware(nil, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Fatal("token com URL externa chegou ao handler")
	})).ServeHTTP(rec, req)
	if rec.Code != 401 || strings.Contains(rec.Body.String(), signed) || requests.Load() != 2 {
		t.Fatal("URL ou credencial do token foi aceita ou exposta")
	}
}

func TestJWKSConfiguration(t *testing.T) {
	for _, tc := range []struct {
		url   string
		valid bool
	}{
		{"https://id.example.test/certs", true},
		{"http://127.0.0.1:18981/certs", true},
		{"http://[::1]/certs", true},
		{"http://localhost/certs", true},
		{"http://id.example.test/certs", false},
		{"https://usuario:senha@id.example.test/certs", false},
		{"https://id.example.test/certs?token=abc", false},
		{"/certs", false},
	} {
		if trustedURL(tc.url) != tc.valid {
			t.Errorf("URL %q: resultado inesperado", tc.url)
		}
	}
	var redirected atomic.Int64
	target := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { redirected.Add(1) }))
	defer target.Close()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, target.URL, http.StatusFound)
	}))
	defer server.Close()
	if _, err := NewJWKSVerifier(context.Background(), server.URL, server.URL, "api"); err == nil || redirected.Load() != 0 {
		t.Fatal("redirecionamento JWKS aceito")
	}
	for _, cfg := range [][3]string{{"", server.URL, "api"}, {server.URL, "", "api"}, {server.URL, server.URL, ""}} {
		if _, err := NewJWKSVerifier(context.Background(), cfg[0], cfg[1], cfg[2]); err == nil {
			t.Fatal("configuração parcial aceita")
		}
	}
}
