package main

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"os"
	"path/filepath"
	"testing"
)

func TestConfigureDoesNotRequireDatabaseAtStartup(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	public, err := x509.MarshalPKIXPublicKey(&key.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(t.TempDir(), "public.pem")
	if err := os.WriteFile(path, pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: public}), 0600); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"OIDC_JWKS_URL", "MP_QA_PORT", "MP_CLIENT_ID", "MP_CLIENT_SECRET", "MP_WEBHOOK_SECRET", "MP_TOKEN_KEY", "MP_PANEL_ORIGIN", "MP_API_ORIGIN", "MP_MODE"} {
		t.Setenv(name, "")
	}
	t.Setenv("DATABASE_URL", "host=/treinopp-socket-inexistente port=1 user=teste dbname=teste sslmode=disable")
	t.Setenv("OIDC_ISSUER", "issuer")
	t.Setenv("OIDC_AUDIENCE", "audience")
	t.Setenv("OIDC_PUBLIC_KEY_FILE", path)
	handler, db, err := configure(context.Background())
	if err != nil || handler == nil || db == nil {
		t.Fatalf("configuração sem conexão: %v", err)
	}
	defer db.Close()
	if db.Stats().OpenConnections != 0 {
		t.Fatal("banco conectado antes da consulta de prontidão")
	}
}

func TestConfigure(t *testing.T) {
	for _, name := range []string{"DATABASE_URL", "OIDC_ISSUER", "OIDC_AUDIENCE", "OIDC_PUBLIC_KEY_FILE", "OIDC_JWKS_URL"} {
		t.Setenv(name, "")
	}
	handler, db, err := configure(context.Background())
	if err != nil || handler == nil || db != nil {
		t.Fatalf("sem configuração: %v", err)
	}
	t.Setenv("DATABASE_URL", "segredo")
	if _, _, err := configure(context.Background()); err == nil {
		t.Fatal("configuração parcial aceita")
	}
	t.Setenv("OIDC_ISSUER", "issuer")
	t.Setenv("OIDC_AUDIENCE", "audience")
	t.Setenv("OIDC_PUBLIC_KEY_FILE", "arquivo-inexistente")
	if _, _, err := configure(context.Background()); err == nil {
		t.Fatal("chave inexistente aceita")
	}
	t.Setenv("OIDC_JWKS_URL", "https://example.test/certs")
	if _, _, err := configure(context.Background()); err == nil {
		t.Fatal("dois modos de autenticação aceitos")
	}
	t.Setenv("OIDC_PUBLIC_KEY_FILE", "")
	t.Setenv("OIDC_JWKS_URL", "http://example.test/certs")
	if _, _, err := configure(context.Background()); err == nil {
		t.Fatal("JWKS remoto sem HTTPS aceito")
	}
}
