package main

import (
	"context"
	"net"
	"net/http"
	"strconv"
	"testing"
	"time"
)

func TestRunStopsOnCancellation(t *testing.T) {
	for _, name := range []string{"DATABASE_URL", "OIDC_ISSUER", "OIDC_AUDIENCE", "OIDC_PUBLIC_KEY_FILE", "OIDC_JWKS_URL"} {
		t.Setenv(name, "")
	}
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := listener.Addr().String()
	port := listener.Addr().(*net.TCPAddr).Port
	if err := listener.Close(); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PORT", strconv.Itoa(port))
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- run(ctx) }()
	client := &http.Client{Timeout: time.Second}
	deadline := time.Now().Add(3 * time.Second)
	for {
		resp, err := client.Get("http://" + addr + "/healthz")
		if err == nil {
			resp.Body.Close()
			if resp.StatusCode != http.StatusOK {
				t.Fatalf("saúde retornou %d", resp.StatusCode)
			}
			break
		}
		select {
		case startupErr := <-done:
			t.Fatalf("servidor encerrou antes de iniciar: %v", startupErr)
		default:
		}
		if time.Now().After(deadline) {
			t.Fatal("servidor não iniciou:", err)
		}
		time.Sleep(20 * time.Millisecond)
	}
	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("servidor não encerrou em cinco segundos")
	}
	listener, err = net.Listen("tcp", addr)
	if err != nil {
		t.Fatal("porta não liberada:", err)
	}
	if err := listener.Close(); err != nil {
		t.Fatal(err)
	}
}

func TestAddress(t *testing.T) {
	for _, tc := range []struct {
		port string
		want string
	}{
		{"", "127.0.0.1:8080"},
		{"8081", "127.0.0.1:8081"},
		{"1", "127.0.0.1:1"},
		{"65535", "127.0.0.1:65535"},
		{"0", ""},
		{"65536", ""},
		{"abc", ""},
		{"-1", ""},
		{" 8080", ""},
	} {
		t.Run(tc.port, func(t *testing.T) {
			got, err := address(tc.port)
			if tc.want == "" {
				if err == nil {
					t.Fatal("esperava erro de porta inválida")
				}
				return
			}
			if err != nil || got != tc.want {
				t.Fatalf("address(%q) = %q, %v; esperado %q", tc.port, got, err, tc.want)
			}
		})
	}
}
