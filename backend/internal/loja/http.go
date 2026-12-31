package loja

import (
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

var errInvalido = errors.New("dados inválidos")
var errConflito = errors.New("conflito")

type lista[T any] struct {
	Items []T   `json:"items"`
	Total int64 `json:"total"`
}
type idResposta struct {
	ID int64 `json:"id"`
}
type operacao func(http.ResponseWriter, *http.Request, int64, int64) (any, int, error)

func registrar(mux *http.ServeMux, db *sql.DB, rota string, fn operacao) {
	mux.HandleFunc(rota, func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		resultado, status, err := fn(w, r, a, u)
		switch {
		case errors.Is(err, errCorpo):
			return
		case errors.Is(err, errInvalido):
			web.Error(w, 400, "dados_invalidos", "Dados inválidos.")
		case errors.Is(err, sql.ErrNoRows):
			web.Error(w, 404, "nao_encontrado", "Recurso não encontrado.")
		case errors.Is(err, errConflito):
			web.Error(w, 409, "conflito", "Operação em conflito.")
		case err != nil:
			var pg interface{ SQLState() string }
			if errors.As(err, &pg) && pg.SQLState() == "23505" {
				web.Error(w, 409, "conflito", "Operação em conflito.")
				return
			}
			web.Error(w, 500, "erro_interno", "Erro interno.")
		default:
			if status == 204 {
				w.WriteHeader(204)
				return
			}
			w.Header().Set("Cache-Control", "no-store")
			web.JSON(w, status, resultado)
		}
	})
}

var errCorpo = errors.New("corpo inválido")

func lerID(r *http.Request, nome string) (int64, error) {
	id, err := strconv.ParseInt(r.PathValue(nome), 10, 64)
	if err != nil || id <= 0 {
		return 0, errInvalido
	}
	return id, nil
}
func texto(s string, n int) bool {
	return s != "" && utf8.ValidString(s) && utf8.RuneCountInString(s) <= n && !strings.ContainsRune(s, 0)
}
func chave(r *http.Request) (string, error) {
	values := r.Header.Values("Idempotency-Key")
	if len(values) != 1 || len(values[0]) < 8 || len(values[0]) > 128 || strings.TrimSpace(values[0]) != values[0] || strings.ContainsAny(values[0], "\r\n\x00") {
		return "", errInvalido
	}
	return values[0], nil
}
func resumo(v any) string {
	b, _ := json.Marshal(v)
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}
func bloquearChave(r *http.Request, tx *sql.Tx, a, u int64, k string) error {
	_, err := tx.ExecContext(r.Context(), "SELECT pg_advisory_xact_lock(hashtextextended($1,0))", fmt.Sprintf("%d:%d:%s", a, u, k))
	return err
}
func Register(mux *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}"
	registrar(mux, db, "GET "+base+"/produtos", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		return listarProdutos(w, r, db, a)
	})
	registrar(mux, db, "POST "+base+"/produtos", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		var e produtoEntrada
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return salvarProduto(r, db, a, 0, e)
	})
	registrar(mux, db, "PUT "+base+"/produtos/{produtoId}", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := lerID(r, "produtoId")
		if err != nil {
			return nil, 0, err
		}
		var e produtoEntrada
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return salvarProduto(r, db, a, id, e)
	})
	registrar(mux, db, "GET "+base+"/produtos/{produtoId}/movimentacoes", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := lerID(r, "produtoId")
		if err != nil {
			return nil, 0, err
		}
		return listarMovimentos(w, r, db, a, id)
	})
	registrar(mux, db, "POST "+base+"/produtos/{produtoId}/movimentacoes", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := lerID(r, "produtoId")
		if err != nil {
			return nil, 0, err
		}
		var e ajusteEntrada
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return ajustar(r, db, a, u, id, e)
	})
	registrar(mux, db, "GET "+base+"/vendas", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		return listarVendas(w, r, db, a)
	})
	registrar(mux, db, "POST "+base+"/vendas", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		var e vendaEntrada
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return vender(r, db, a, u, e)
	})
	registrar(mux, db, "POST "+base+"/vendas/{vendaId}/estorno", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := lerID(r, "vendaId")
		if err != nil {
			return nil, 0, err
		}
		var e struct {
			Motivo string `json:"motivo"`
		}
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return estornarVenda(r, db, a, u, id, e.Motivo)
	})
	registrar(mux, db, "GET "+base+"/comissoes/configuracao", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		return lerConfiguracao(r, db, a)
	})
	registrar(mux, db, "PUT "+base+"/comissoes/configuracao", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		var e configuracao
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return salvarConfiguracao(r, db, a, e)
	})
	registrar(mux, db, "GET "+base+"/comissoes", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		return listarComissoes(w, r, db, a)
	})
	registrar(mux, db, "POST "+base+"/comissoes", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		var e comissaoEntrada
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return atribuir(r, db, a, e)
	})
	registrar(mux, db, "POST "+base+"/comissoes/{comissaoId}/acerto", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := lerID(r, "comissaoId")
		if err != nil {
			return nil, 0, err
		}
		var e struct {
			Confirmado bool `json:"confirmado"`
		}
		if !web.Decode(w, r, &e) {
			return nil, 0, errCorpo
		}
		return acertar(r, db, a, u, id, e.Confirmado)
	})
	registrar(mux, db, "GET "+base+"/recebimentos-comissionaveis", func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		return listarRecebimentos(w, r, db, a)
	})
}
