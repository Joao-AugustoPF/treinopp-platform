package main

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"os"
)

type escopo struct {
	ID   string `json:"id"`
	Nome string `json:"name"`
}

func habilitarSessaoAluno(ctx context.Context) error {
	host := os.Getenv("LOGIN_HOST")
	if (host != "login.treinopp.com" && host != "login.example.org") || os.Getenv("KC_BOOTSTRAP_ADMIN_PASSWORD") == "" || os.Getenv("TREINOPP_CADASTRO") != "fechado" {
		return etapa("Confira o ambiente de login do piloto.")
	}
	k := novoCliente(host)
	if err := k.autenticar(ctx); err != nil {
		return err
	}
	var apps []struct {
		ID         string            `json:"id"`
		ClientID   string            `json:"clientId"`
		Public     bool              `json:"publicClient"`
		Direct     bool              `json:"directAccessGrantsEnabled"`
		Attributes map[string]string `json:"attributes"`
	}
	if _, err := k.chamar(ctx, adminRealm+"/clients?clientId=treinopp-app", nil, 200, &apps); err != nil {
		return err
	}
	if len(apps) != 1 || apps[0].ClientID != "treinopp-app" || apps[0].ID == "" || !apps[0].Public || apps[0].Direct || apps[0].Attributes["pkce.code.challenge.method"] != "S256" {
		return etapa("Cliente móvel inesperado.")
	}
	var scopes []escopo
	if _, err := k.chamar(ctx, adminRealm+"/client-scopes", nil, 200, &scopes); err != nil {
		return err
	}
	id := ""
	for _, s := range scopes {
		if s.Nome == "offline_access" {
			id = s.ID
		}
	}
	if id == "" {
		return etapa("Escopo offline_access ausente.")
	}
	path := adminRealm + "/clients/" + url.PathEscape(apps[0].ID) + "/optional-client-scopes"
	for attempt := 0; attempt < 2; attempt++ {
		var linked []escopo
		if _, err := k.chamar(ctx, path, nil, 200, &linked); err != nil {
			return err
		}
		for _, s := range linked {
			if s.ID == id && s.Nome == "offline_access" {
				fmt.Println("SESSAO_ALUNO_OK treinopp-app offline_access opcional")
				return nil
			}
		}
		if attempt == 0 {
			if _, err := k.requisicao(ctx, http.MethodPut, path+"/"+url.PathEscape(id), nil, 204, nil); err != nil {
				return err
			}
		}
	}
	return etapa("Não foi possível confirmar o escopo do aplicativo.")
}
