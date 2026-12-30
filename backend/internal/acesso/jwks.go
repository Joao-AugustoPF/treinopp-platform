package acesso

import (
	"context"
	"crypto/rsa"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	jose "github.com/go-jose/go-jose/v4"
)

var errJWKS = errors.New("configuração ou chaves JWKS inválidas")

const (
	jwksLifetime      = 5 * time.Minute
	jwksRetryInterval = 5 * time.Second
	maxJWKSBytes      = 1 << 20
)

type jwksCache struct {
	mu          sync.Mutex
	url         string
	client      *http.Client
	keys        map[string]*rsa.PublicKey
	loadedAt    time.Time
	lastAttempt time.Time
}

// NewJWKSVerifier usa apenas a URL fornecida pela configuração da API.
func NewJWKSVerifier(ctx context.Context, endpoint, issuer, audience string) (*Verifier, error) {
	if !trustedURL(endpoint) || !trustedURL(issuer) || strings.TrimSpace(audience) == "" {
		return nil, errJWKS
	}
	cache := &jwksCache{
		url: endpoint,
		client: &http.Client{
			Timeout:       3 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
	}
	if err := cache.load(ctx); err != nil {
		return nil, err
	}
	// A primeira rotação pode ser consultada imediatamente após a carga inicial.
	cache.lastAttempt = time.Time{}
	return &Verifier{jwks: cache, issuer: issuer, audience: audience}, nil
}

func trustedURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Opaque != "" {
		return false
	}
	if u.Scheme == "https" {
		return true
	}
	ip := net.ParseIP(u.Hostname())
	return u.Scheme == "http" && (u.Hostname() == "localhost" || (ip != nil && ip.IsLoopback()))
}

// load é chamado na inicialização ou com o mutex adquirido.
func (c *jwksCache) load(ctx context.Context) error {
	c.lastAttempt = time.Now()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.url, nil)
	if err != nil {
		return errJWKS
	}
	resp, err := c.client.Do(req)
	if err != nil {
		return errJWKS
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return errJWKS
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxJWKSBytes+1))
	if err != nil || len(body) > maxJWKSBytes {
		return errJWKS
	}
	var set jose.JSONWebKeySet
	if json.Unmarshal(body, &set) != nil {
		return errJWKS
	}
	keys := make(map[string]*rsa.PublicKey)
	seen := make(map[string]bool)
	for _, item := range set.Keys {
		if item.KeyID == "" {
			continue
		}
		if seen[item.KeyID] {
			return errJWKS
		}
		seen[item.KeyID] = true
		key, ok := item.Key.(*rsa.PublicKey)
		if !ok || key.N == nil || key.N.BitLen() < 2048 || len(item.KeyID) > 256 ||
			(item.Use != "" && item.Use != "sig") || (item.Algorithm != "" && item.Algorithm != "RS256") {
			continue
		}
		keys[item.KeyID] = key
	}
	if len(keys) == 0 {
		return errJWKS
	}
	c.keys = keys
	c.loadedAt = time.Now()
	return nil
}

func (c *jwksCache) key(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := time.Now()
	key := c.keys[kid]
	if key != nil && now.Sub(c.loadedAt) < jwksLifetime {
		return key, nil
	}
	if !c.lastAttempt.IsZero() && now.Sub(c.lastAttempt) < jwksRetryInterval {
		return nil, errToken
	}
	if err := c.load(ctx); err != nil {
		return nil, errToken
	}
	key = c.keys[kid]
	if key == nil {
		return nil, errToken
	}
	return key, nil
}
