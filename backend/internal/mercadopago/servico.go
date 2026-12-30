package mercadopago

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

var (
	errDados        = errors.New("dados inválidos")
	errAcesso       = errors.New("acesso negado")
	errConflito     = errors.New("conflito")
	errIndisponivel = errors.New("mercado pago indisponível")
	errAssinatura   = errors.New("assinatura inválida")
)

type Config struct {
	ClientID, ClientSecret, WebhookSecret, TokenKey string
	PanelOrigin, APIOrigin, Mode                    string
}

type Service struct {
	config Config
	aead   cipher.AEAD
	client *http.Client
	base   string
}

func origemHTTPS(s string) bool {
	u, err := url.Parse(s)
	return err == nil && u.Scheme == "https" && u.Host != "" && u.User == nil &&
		(u.Path == "" || u.Path == "/") && u.RawQuery == "" && u.Fragment == "" && u.Opaque == ""
}

// New desabilita a integração quando faltam credenciais; as baixas manuais continuam disponíveis.
func New(c Config) (*Service, error) {
	s := &Service{config: c, base: "https://api.mercadopago.com", client: &http.Client{
		Timeout:       8 * time.Second,
		CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse },
	}}
	if c.ClientID == "" || c.ClientSecret == "" || c.WebhookSecret == "" || c.TokenKey == "" ||
		c.PanelOrigin == "" || c.APIOrigin == "" || c.Mode == "" {
		return s, nil
	}
	key, err := base64.StdEncoding.DecodeString(c.TokenKey)
	if err != nil || len(key) != 32 || !origemHTTPS(c.PanelOrigin) || !origemHTTPS(c.APIOrigin) ||
		(c.Mode != "sandbox" && c.Mode != "live") {
		return nil, errors.New("configuração do Mercado Pago inválida")
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	s.aead, err = cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	s.config.PanelOrigin = strings.TrimRight(c.PanelOrigin, "/")
	s.config.APIOrigin = strings.TrimRight(c.APIOrigin, "/")
	return s, nil
}

func (s *Service) disponivel() bool { return s != nil && s.aead != nil }

func (s *Service) cifrar(academia int64, finalidade, valor string) ([]byte, error) {
	nonce := make([]byte, s.aead.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	return s.aead.Seal(nonce, nonce, []byte(valor), []byte(fmt.Sprintf("%s:%d:%s", s.config.Mode, academia, finalidade))), nil
}

func (s *Service) decifrar(academia int64, finalidade string, dado []byte) (string, error) {
	n := s.aead.NonceSize()
	if len(dado) < n {
		return "", errIndisponivel
	}
	plain, err := s.aead.Open(nil, dado[:n], dado[n:], []byte(fmt.Sprintf("%s:%d:%s", s.config.Mode, academia, finalidade)))
	if err != nil {
		return "", errIndisponivel
	}
	return string(plain), nil
}

func aleatorio() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// Nunca devolve corpos de erro do provedor, pois podem conter credenciais.
func (s *Service) chamar(ctx context.Context, method, path, token string, input, output any, headers map[string]string) error {
	var body io.Reader
	if input != nil {
		b, err := json.Marshal(input)
		if err != nil {
			return errIndisponivel
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, s.base+path, body)
	if err != nil {
		return errIndisponivel
	}
	if input != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	res, err := s.client.Do(req)
	if err != nil {
		return errIndisponivel
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return errIndisponivel
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, (1<<20)+1))
	if err != nil || len(data) > 1<<20 || json.Unmarshal(data, output) != nil {
		return errIndisponivel
	}
	return nil
}

type identificador string

func (id *identificador) UnmarshalJSON(b []byte) error {
	var value string
	if len(b) > 0 && b[0] == '"' {
		if err := json.Unmarshal(b, &value); err != nil {
			return err
		}
	} else {
		value = string(b)
	}
	if !numeroID(value) {
		return errDados
	}
	*id = identificador(value)
	return nil
}

func numeroID(s string) bool {
	if len(s) < 1 || len(s) > 30 || s[0] == '0' {
		return false
	}
	for _, c := range s {
		if c < '0' || c > '9' {
			return false
		}
	}
	return true
}
