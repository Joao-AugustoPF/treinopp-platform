// Utilitário de instalação. Não é incluído na imagem que serve a API.
package main

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"database/sql"
	"encoding/base64"
	"errors"
	"fmt"
	"net/url"
	"os"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
	"treinopp/backend/internal/cadastro"
	"treinopp/backend/internal/web"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	executar := instalar
	if len(os.Args) > 1 {
		if len(os.Args) != 2 || (os.Args[1] != "revisao-apple" && os.Args[1] != "sessao-aluno") {
			fmt.Fprintln(os.Stderr, "Modo de instalação desconhecido.")
			os.Exit(1)
		}
		executar = revisar
		if os.Args[1] == "sessao-aluno" {
			executar = habilitarSessaoAluno
		}
	}
	if err := executar(ctx); err != nil {
		// Respostas do provedor e erros do banco podem conter dados pessoais.
		var falha etapa
		if errors.As(err, &falha) {
			fmt.Fprintln(os.Stderr, falha)
		} else {
			fmt.Fprintln(os.Stderr, "Instalação indisponível ou base já utilizada. Confira a conta e o banco.")
		}
		os.Exit(1)
	}
}

type etapa string

func (e etapa) Error() string { return string(e) }

func senhaInicial(destino string) (string, string, error) {
	const invalida = etapa("Chave pública de entrega inválida.")
	der, err := base64.StdEncoding.DecodeString(destino)
	if err != nil {
		return "", "", invalida
	}
	k, err := x509.ParsePKIXPublicKey(der)
	pub, ok := k.(*rsa.PublicKey)
	if err != nil || !ok || pub.N.BitLen() < 3072 {
		return "", "", invalida
	}
	senha := rand.Text()
	pacote, err := rsa.EncryptOAEP(sha256.New(), rand.Reader, pub, []byte(senha), nil)
	if err != nil {
		return "", "", invalida
	}
	return senha, base64.StdEncoding.EncodeToString(pacote), nil
}

func instalar(ctx context.Context) error {
	host := os.Getenv("LOGIN_HOST")
	email := strings.TrimSpace(os.Getenv("GESTOR_EMAIL"))
	nome, sobrenome, completo := strings.Cut(strings.TrimSpace(os.Getenv("GESTOR_NOME")), " ")
	origem := url.URL{Scheme: "https", Host: host, Path: "/realms/treinopp"}
	if os.Getenv("TREINOPP_CADASTRO") != "fechado" || host == "" || strings.ContainsAny(host, "/:@?# ") ||
		!web.ValidEmail(email) || !completo || os.Getenv("KC_BOOTSTRAP_ADMIN_PASSWORD") == "" {
		return etapa("Confira o cadastro fechado, a origem e o gestor.")
	}
	senha, envelope, err := senhaInicial(os.Getenv("GESTOR_CHAVE_PUBLICA"))
	if err != nil {
		return err
	}
	db, err := sql.Open("pgx", os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer db.Close()
	cliente := novoCliente(host)
	registrar := func() (string, error) {
		return cliente.criar(ctx, email, nome, sobrenome, senha)
	}
	a, err := cadastro.PrimeiraAcademia(ctx, db, os.Getenv("ACADEMIA_NOME"), origem.String(), registrar)
	if err != nil {
		return err
	}
	fmt.Println("Entrega cifrada:", envelope)
	var quantidade int
	err = db.QueryRowContext(ctx, `SELECT count(*) FROM exercicios e WHERE e.academia_id=$1
		AND EXISTS (SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p USING (academia_id,usuario_id)
			JOIN liberacoes_espacos l USING (academia_id,usuario_id)
			WHERE v.academia_id=e.academia_id AND v.ativo AND p.papel='admin' AND l.tipo='academia')`, a.ID).Scan(&quantidade)
	if err != nil || quantidade == 0 {
		return etapa("Confira o vínculo e o catálogo instalados.")
	}
	fmt.Printf("Academia criada. Administrador ativo. Exercícios disponíveis: %d.\n", quantidade)
	return nil
}
