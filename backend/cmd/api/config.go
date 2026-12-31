package main

import (
	"context"
	"database/sql"
	"net/http"
	"os"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/acompanhamento"
	"treinopp/backend/internal/agenda"
	"treinopp/backend/internal/arquivos"
	"treinopp/backend/internal/auditoria"
	"treinopp/backend/internal/avisos"
	"treinopp/backend/internal/cadastro"
	"treinopp/backend/internal/caixa"
	"treinopp/backend/internal/catalogo"
	"treinopp/backend/internal/central"
	"treinopp/backend/internal/financeiro"
	"treinopp/backend/internal/fiscal"
	"treinopp/backend/internal/historico"
	"treinopp/backend/internal/httpapi"
	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/loja"
	"treinopp/backend/internal/mercadopago"
	"treinopp/backend/internal/nacional"
	"treinopp/backend/internal/rotinas"
	"treinopp/backend/internal/servidor"
	"treinopp/backend/internal/social"
	"treinopp/backend/internal/treinos"
)

func configure(ctx context.Context) (http.Handler, *sql.DB, error) {
	verifier, db, err := servidor.Abrir(ctx)
	if err != nil {
		return nil, nil, err
	}
	if db == nil {
		return httpapi.NewHandler(nil), nil, nil
	}
	mpConfig := mercadopago.Config{
		ClientID: os.Getenv("MP_CLIENT_ID"), ClientSecret: os.Getenv("MP_CLIENT_SECRET"),
		WebhookSecret: os.Getenv("MP_WEBHOOK_SECRET"), TokenKey: os.Getenv("MP_TOKEN_KEY"),
		PanelOrigin: os.Getenv("MP_PANEL_ORIGIN"), APIOrigin: os.Getenv("MP_API_ORIGIN"), Mode: os.Getenv("MP_MODE"),
	}
	var mp *mercadopago.Service
	if port := os.Getenv("MP_QA_PORT"); port != "" {
		mp, err = mercadopago.NewQA(mpConfig, port)
	} else {
		mp, err = mercadopago.New(mpConfig)
	}
	if err != nil {
		db.Close()
		return nil, nil, err
	}
	private := http.NewServeMux()
	acesso.Register(private, db)
	acompanhamento.Register(private, db)
	caixa.Register(private, db)
	cadastro.Register(private, db)
	catalogo.Register(private, db)
	central.Register(private, db)
	historico.Register(private, db)
	loja.Register(private, db)
	financeiro.Register(private, db)
	agenda.Register(private, db)
	social.Register(private, db)
	arquivos.Register(private, db)
	avisos.Register(private, db)
	mp.Register(private, db)
	mux := http.NewServeMux()
	err = registrarMensagens(mux, os.Getenv("MENSAGENS_ORIGEM"))
	if err != nil {
		db.Close()
		return nil, nil, err
	}
	inteligencia, err := ia.Novo()
	if err != nil {
		db.Close()
		return nil, nil, err
	}
	inteligencia.Registrar(private, db)
	treinos.Register(private, db, inteligencia)
	treinos.RegistrarIA(private, db, inteligencia)
	nacionalCliente, err := nacional.Novo()
	if err != nil {
		db.Close()
		return nil, nil, err
	}
	fiscal.Registrar(private, db, nacionalCliente)
	arquivos.RegisterMidia(mux, db)
	mux.HandleFunc("POST /triagem", treinos.ResponderLink(db, inteligencia))
	mux.HandleFunc("POST /mercadopago/webhook", mp.Webhook(db))
	authenticated := verifier.Middleware(db, auditoria.Registrar(db, private))
	mux.HandleFunc("/v1/", func(w http.ResponseWriter, r *http.Request) {
		timeout := 10 * time.Second
		if strings.HasSuffix(r.URL.Path, "/recorrencia") ||
			(r.Method == http.MethodPost && (strings.Contains(r.URL.Path, "/ia/") || strings.Contains(r.URL.Path, "/fiscal/"))) {
			timeout = 45 * time.Second
		}
		if r.Method == "POST" && strings.HasSuffix(r.URL.Path, "/arquivos") {
			timeout = 60 * time.Second
		}
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		authenticated.ServeHTTP(w, r.WithContext(ctx))
	})
	mux.Handle("/", httpapi.NewHandler(db))
	err = rotinas.Agendar(ctx,
		rotinas.Tarefa{Nome: "avisos", Intervalo: time.Minute, Executar: func(c context.Context) (int, error) { return avisos.AtualizarCaixa(c, db) }},
		rotinas.Tarefa{Nome: "agentes", Intervalo: 3 * time.Second, Executar: func(c context.Context) (int, error) { return inteligencia.ProcessarTarefas(c, db) }},
		rotinas.Tarefa{Nome: "nfse", Intervalo: time.Minute, Executar: func(c context.Context) (int, error) { return fiscal.Processar(c, db, nacionalCliente, 20) }},
		rotinas.Tarefa{Nome: "recorrencias", Intervalo: 5 * time.Minute, Executar: func(c context.Context) (int, error) { return mp.ReconciliarLote(c, db, 20) }},
	)
	if err != nil {
		db.Close()
		return nil, nil, err
	}
	return mux, db, nil
}
