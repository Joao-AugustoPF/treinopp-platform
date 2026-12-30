package avisos

import (
	"context"
	"database/sql"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

type transporteFalso struct {
	ticket, codigo    string
	err               error
	enviados, recibos int
}

func (f *transporteFalso) Enviar(_ context.Context, _ string, _ int64) (string, string, error) {
	f.enviados++
	return f.ticket, f.codigo, f.err
}
func (f *transporteFalso) Recibo(_ context.Context, _ string) (string, error) {
	f.recibos++
	return f.codigo, f.err
}
func TestEntregaComTransporteLocal(t *testing.T) {
	ctx := context.Background()
	f := &transporteFalso{ticket: "ticket-ensaio"}
	d := entregar(ctx, f, "token-ensaio", 12, sql.NullString{}, 0)
	if d.estado != "recibo" || d.ticket != "ticket-ensaio" || d.espera != 15*time.Minute || f.enviados != 1 {
		t.Fatalf("envio: %+v", d)
	}
	ticket := sql.NullString{String: "ticket-ensaio", Valid: true}
	d = entregar(ctx, f, "token-ensaio", 12, ticket, 0)
	if d.estado != "concluido" || f.recibos != 1 || f.enviados != 1 {
		t.Fatalf("recibo: %+v", d)
	}
	f.codigo = "DeviceNotRegistered"
	f.err = errors.New("recusado")
	d = entregar(ctx, f, "token-ensaio", 12, ticket, 0)
	if !d.invalido || d.estado != "falhou" {
		t.Fatalf("invalidação: %+v", d)
	}
	f.codigo = ""
	d = entregar(ctx, f, "token-ensaio", 12, sql.NullString{}, 0)
	if d.estado != "pendente" || d.espera <= 0 {
		t.Fatalf("repetição: %+v", d)
	}
	d = entregar(ctx, f, "token-ensaio", 12, ticket, 4)
	if d.estado != "falhou" || d.ticket != "ticket-ensaio" {
		t.Fatalf("limite: %+v", d)
	}
}

type transporteHTTP func(*http.Request) (*http.Response, error)

func (f transporteHTTP) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestExpoSemRede(t *testing.T) {
	chamadas := 0
	e := &expo{cliente: &http.Client{Transport: transporteHTTP(func(r *http.Request) (*http.Response, error) {
		chamadas++
		b, err := io.ReadAll(r.Body)
		if err != nil {
			t.Fatal(err)
		}
		resposta := `{"data":{"status":"ok","id":"ticket-ensaio"}}`
		if chamadas == 1 {
			if r.URL.Path != "/--/api/v2/push/send" || !strings.Contains(string(b), `"id":42`) ||
				strings.Contains(string(b), "financeiro") || strings.Contains(string(b), "saude") {
				t.Fatal("payload inválido")
			}
		} else {
			if r.URL.Path != "/--/api/v2/push/getReceipts" || !strings.Contains(string(b), "ticket-ensaio") {
				t.Fatal("recibo inválido")
			}
			resposta = `{"data":{"ticket-ensaio":{"status":"error","details":{"error":"DeviceNotRegistered"}}}}`
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(resposta)), Header: make(http.Header)}, nil
	})}}
	ticket, _, err := e.Enviar(context.Background(), "ExpoPushToken[ensaio]", 42)
	if err != nil || ticket != "ticket-ensaio" {
		t.Fatal("ticket não recebido")
	}
	codigo, err := e.Recibo(context.Background(), ticket)
	if err == nil || codigo != "DeviceNotRegistered" {
		t.Fatal("recibo inválido não identificado")
	}
}
func TestValidacaoAvisos(t *testing.T) {
	for _, s := range []string{"info", "warning", "success", "error"} {
		if !tipoValido(s) {
			t.Fatal(s)
		}
	}
	if tipoValido("outro") || tokenValido("ExpoPushToken[]") || tokenValido("outro") ||
		!tokenValido("ExponentPushToken[ensaio]") || textoValido("  ", 10) || textoValido("a\x00", 10) {
		t.Fatal("validação incorreta")
	}
}
