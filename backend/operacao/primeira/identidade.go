package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"
)

const adminRealm = "/admin/realms/treinopp"

type identidade struct {
	host   string
	token  string
	client *http.Client
}

func novoCliente(host string) *identidade {
	return &identidade{host: host, client: &http.Client{
		Timeout:       12 * time.Second,
		Transport:     &http.Transport{},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
}

// Endereço fixo na rede privada. Nenhum segredo passa pelo proxy público.
func (k *identidade) chamar(ctx context.Context, rota string, corpo io.Reader, esperado int, destino any) (string, error) {
	metodo := http.MethodGet
	if corpo != nil {
		metodo = http.MethodPost
	}
	return k.requisicao(ctx, metodo, rota, corpo, esperado, destino)
}

func (k *identidade) requisicao(ctx context.Context, metodo, rota string, corpo io.Reader, esperado int, destino any) (string, error) {
	req, err := http.NewRequestWithContext(ctx, metodo, "http://identidade:8080"+rota, corpo)
	if err != nil {
		return "", err
	}
	req.Host = k.host
	req.Header.Set("X-Forwarded-Proto", "https")
	req.Header.Set("X-Forwarded-Port", "443")
	if k.token == "" {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	} else {
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+k.token)
	}
	r, err := k.client.Do(req)
	if err != nil {
		return "", etapa("Provedor indisponível.")
	}
	defer r.Body.Close()
	if r.StatusCode != esperado {
		return "", etapa(fmt.Sprintf("Provedor recusou %s %s (HTTP %d).", metodo, rota, r.StatusCode))
	}
	if destino != nil && json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(destino) != nil {
		return "", etapa("Resposta de identidade incompleta.")
	}
	return r.Header.Get("Location"), nil
}

func (k *identidade) autenticar(ctx context.Context) error {
	form := url.Values{"client_id": {"admin-cli"}, "grant_type": {"password"},
		"username": {"operador"}, "password": {os.Getenv("KC_BOOTSTRAP_ADMIN_PASSWORD")}}
	var sessao struct {
		Token string `json:"access_token"`
	}
	_, err := k.chamar(ctx, "/realms/master/protocol/openid-connect/token", strings.NewReader(form.Encode()), 200, &sessao)
	if err != nil {
		return err
	}
	if sessao.Token == "" {
		return etapa("Autenticação do operador indisponível.")
	}
	k.token = sessao.Token
	var realm struct {
		Realm                                                  string
		RegistrationAllowed, ResetPasswordAllowed, VerifyEmail bool
	}
	if _, err := k.chamar(ctx, adminRealm, nil, 200, &realm); err != nil {
		return err
	}
	if realm.Realm != "treinopp" || realm.RegistrationAllowed || realm.ResetPasswordAllowed || !realm.VerifyEmail {
		return etapa("O piloto precisa estar fechado.")
	}
	return nil
}

func (k *identidade) criar(ctx context.Context, email, nome, sobrenome, senha string) (string, error) {
	if err := k.autenticar(ctx); err != nil {
		return "", err
	}
	var total int
	if _, err := k.chamar(ctx, adminRealm+"/users/count", nil, 200, &total); err != nil {
		return "", err
	}
	if total != 0 {
		return "", etapa("Já existem contas. Nenhuma conta será alterada.")
	}
	return k.novaConta(ctx, email, nome, sobrenome, senha, true)
}

func (k *identidade) novaConta(ctx context.Context, email, nome, sobrenome, senha string, temporaria bool) (string, error) {
	acoes := []string{}
	if temporaria {
		acoes = append(acoes, "UPDATE_PASSWORD")
	}
	dados, err := json.Marshal(map[string]any{
		"enabled": true, "emailVerified": true, "email": email, "username": email,
		"firstName": nome, "lastName": sobrenome,
		"requiredActions": acoes,
		"credentials":     []any{map[string]any{"type": "password", "temporary": temporaria, "value": senha}},
	})
	if err != nil {
		return "", err
	}
	local, err := k.chamar(ctx, adminRealm+"/users", bytes.NewReader(dados), 201, nil)
	if err != nil {
		return "", err
	}
	u, err := url.Parse(local)
	if err != nil || !regexp.MustCompile("^"+adminRealm+"/users/[a-f0-9-]{36}$").MatchString(u.Path) {
		return "", etapa("Identificador de conta ausente.")
	}
	return strings.TrimPrefix(u.Path, adminRealm+"/users/"), nil
}
