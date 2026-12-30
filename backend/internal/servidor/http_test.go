package servidor

import (
	"bytes"
	"log/slog"
	"strings"
	"testing"
)

func TestServerLogRedactsHTTPMessages(t *testing.T) {
	var logs bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&logs, nil))
	message := []byte("erro-privado /v1/academias/segredo?token=secreto")
	n, err := (serverLog{logger}).Write(message)
	if err != nil || n != len(message) || !strings.Contains(logs.String(), "falha_servidor_http") || strings.Contains(logs.String(), "privado") || strings.Contains(logs.String(), "secreto") {
		t.Fatalf("log HTTP inseguro ou ausente: %s, %v", logs.String(), err)
	}
}
