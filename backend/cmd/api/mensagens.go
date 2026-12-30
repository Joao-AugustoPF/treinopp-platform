package main

import (
	"context"
	"errors"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"time"

	"treinopp/backend/internal/web"
)

// Somente o serviço de mensagens processa eventos e autoriza as operações do canal.
// A API mantém uma origem pública única e repassa o corpo bruto para validar a assinatura.
func registrarMensagens(mux *http.ServeMux, origem string) error {
	var destino http.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		web.Error(w, 503, "mensagens_indisponiveis", "Serviço de mensagens indisponível.")
	})
	if origem != "" {
		u, err := url.Parse(origem)
		if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || (u.Path != "" && u.Path != "/") ||
			(u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "127.0.0.1" || u.Hostname() == "::1"))) {
			return errors.New("MENSAGENS_ORIGEM inválida")
		}
		p := &httputil.ReverseProxy{
			Rewrite: func(p *httputil.ProxyRequest) {
				p.SetURL(u)
				// Não propagar cookies, cabeçalhos de identidade injetados ou dados do proxy público.
				h := make(http.Header)
				for _, key := range []string{"Authorization", "Content-Type", "Idempotency-Key", "X-Hub-Signature-256", "X-Treinopp-Evolution-Secret"} {
					for _, v := range p.Out.Header.Values(key) {
						h.Add(key, v)
					}
				}
				p.Out.Header = h
			},
			ErrorLog: log.New(io.Discard, "", 0),
			ErrorHandler: func(w http.ResponseWriter, r *http.Request, _ error) {
				web.Error(w, 503, "mensagens_indisponiveis", "Serviço de mensagens indisponível.")
			},
		}
		destino = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx, cancel := context.WithTimeout(r.Context(), 48*time.Second)
			defer cancel()
			p.ServeHTTP(w, r.WithContext(ctx))
		})
	}
	const base = "/v1/academias/{id}/whatsapp"
	mux.Handle(base, destino)
	mux.Handle(base+"/", destino)
	mux.Handle("/whatsapp/", destino)
	return nil
}
