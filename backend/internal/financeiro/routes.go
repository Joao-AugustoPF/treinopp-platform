package financeiro

import (
	"database/sql"
	"net/http"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type operacao func(http.ResponseWriter, *http.Request, int64, int64) (any, int, error)

func registrar(mux *http.ServeMux, pattern string, db *sql.DB, roles []string, fn operacao) {
	mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
		academia, usuario, ok := acesso.Require(w, r, db, roles...)
		if !ok {
			return
		}
		value, status, err := fn(w, r, academia, usuario)
		if err == errCorpo {
			return
		}
		if err != nil {
			responderErro(w, err)
			return
		}
		if status == http.StatusNoContent {
			w.WriteHeader(status)
			return
		}
		web.JSON(w, status, value)
	})
}

type idResposta struct {
	ID int64 `json:"id"`
}

func pathID(r *http.Request, name string) (int64, error) {
	id, ok := idPositivo(r.PathValue(name))
	if !ok {
		return 0, errInvalido
	}
	return id, nil
}

func Register(mux *http.ServeMux, db *sql.DB) {
	registrarMatriculas(mux, db)
	registrar(mux, "POST /v1/academias/{id}/planos", db, []string{"admin"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		var input dadosPlano
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		return salvarPlano(r, db, a, 0, input)
	})
	registrar(mux, "GET /v1/academias/{id}/planos", db, nil, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		return listarPlanos(w, r, db, a)
	})
	registrar(mux, "GET /v1/academias/{id}/planos/{planoId}", db, nil, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		id, err := pathID(r, "planoId")
		if err != nil {
			return nil, 0, err
		}
		return consultarPlano(r, db, a, id)
	})
	registrar(mux, "PUT /v1/academias/{id}/planos/{planoId}", db, []string{"admin"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		id, err := pathID(r, "planoId")
		if err != nil {
			return nil, 0, err
		}
		var input dadosPlano
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		return salvarPlano(r, db, a, id, input)
	})
	registrar(mux, "DELETE /v1/academias/{id}/planos/{planoId}", db, []string{"admin"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		id, err := pathID(r, "planoId")
		if err != nil {
			return nil, 0, err
		}
		return desativarPlano(r, db, a, id)
	})
	registrar(mux, "POST /v1/academias/{id}/assinaturas", db, []string{"admin", "recepcao"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		var input struct {
			Aluno  int64  `json:"alunoId"`
			Plano  int64  `json:"planoId"`
			Inicio string `json:"inicio"`
		}
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		return criarAssinatura(r, db, a, input.Aluno, input.Plano, input.Inicio)
	})
	registrar(mux, "GET /v1/academias/{id}/alunos/{alunoId}/assinaturas", db, nil, func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := pathID(r, "alunoId")
		if err != nil {
			return nil, 0, err
		}
		return listarAssinaturas(w, r, db, a, u, id)
	})
	registrar(mux, "DELETE /v1/academias/{id}/assinaturas/{assinaturaId}", db, []string{"admin", "recepcao"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		id, err := pathID(r, "assinaturaId")
		if err != nil {
			return nil, 0, err
		}
		return cancelarAssinatura(r, db, a, id)
	})
	registrar(mux, "POST /v1/academias/{id}/mensalidades/gerar", db, []string{"admin", "recepcao"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		var input struct {
			Competencia string `json:"competencia"`
		}
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		return gerarLote(r, db, a, input.Competencia)
	})
	registrar(mux, "POST /v1/academias/{id}/assinaturas/{assinaturaId}/mensalidades", db, []string{"admin", "recepcao"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		var input struct {
			Competencia string `json:"competencia"`
		}
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		id, err := pathID(r, "assinaturaId")
		if err != nil {
			return nil, 0, err
		}
		return gerarMensalidade(r, db, a, id, input.Competencia)
	})
	registrar(mux, "GET /v1/academias/{id}/alunos/{alunoId}/mensalidades", db, nil, func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := pathID(r, "alunoId")
		if err != nil {
			return nil, 0, err
		}
		return listarMensalidades(w, r, db, a, u, id)
	})
	registrar(mux, "POST /v1/academias/{id}/mensalidades/{mensalidadeId}/pagamentos", db, []string{"admin", "recepcao"}, func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		var input struct {
			Forma  string `json:"forma"`
			Motivo string `json:"motivo"`
		}
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		id, err := pathID(r, "mensalidadeId")
		if err != nil {
			return nil, 0, err
		}
		return pagar(r, db, a, id, u, input.Forma, input.Motivo)
	})
	registrar(mux, "POST /v1/academias/{id}/pagamentos/{pagamentoId}/estorno", db, []string{"admin"}, func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		var input struct {
			Motivo string `json:"motivo"`
		}
		if !web.Decode(w, r, &input) {
			return nil, 0, errCorpo
		}
		id, err := pathID(r, "pagamentoId")
		if err != nil {
			return nil, 0, err
		}
		return estornar(r, db, a, id, u, input.Motivo)
	})
	registrar(mux, "GET /v1/academias/{id}/mensalidades/{mensalidadeId}/pagamentos", db, nil, func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
		id, err := pathID(r, "mensalidadeId")
		if err != nil {
			return nil, 0, err
		}
		return listarPagamentos(w, r, db, a, u, id)
	})
}
