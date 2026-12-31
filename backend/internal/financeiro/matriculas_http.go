package financeiro

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"maps"
	"net/http"
	"strings"

	"treinopp/backend/internal/web"
)

type regrasMatricula struct {
	Trancar           bool `json:"trancar"`
	Congelar          bool `json:"congelar"`
	Minimo            int  `json:"minimoDias"`
	Maximo            int  `json:"maximoDias"`
	Pausas            int  `json:"limitePausas"`
	Antecipar         bool `json:"retornoAntecipado"`
	TransferirAluno   bool `json:"transferirAluno"`
	TransferirUnidade bool `json:"transferirUnidade"`
	Trocar            bool `json:"trocarPlano"`
	ManterFim         bool `json:"manterFimNaTroca"`
	Motivo            bool `json:"exigirMotivo"`
	EmDia             bool `json:"exigirEmDia"`
	Recepcao          bool `json:"recepcao"`
}

type leitor interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

func regrasDoEspaco(r *http.Request, db leitor, academia int64) (regrasMatricula, error) {
	var regras regrasMatricula
	var raw []byte
	err := db.QueryRowContext(r.Context(), "SELECT regras FROM regras_matricula WHERE academia_id=$1", academia).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return regrasMatricula{Trancar: true, Congelar: true, Minimo: 1, Antecipar: true, TransferirAluno: true, TransferirUnidade: true, Trocar: true, Recepcao: true}, nil
	}
	if err != nil {
		return regras, err
	}
	err = json.Unmarshal(raw, &regras)
	return regras, err
}

func validarRegras(raw json.RawMessage) (regrasMatricula, error) {
	var regras regrasMatricula
	if json.Unmarshal(raw, &regras) != nil || regras.Minimo < 1 || regras.Minimo > 3650 ||
		regras.Maximo > 3650 || (regras.Maximo != 0 && regras.Maximo < regras.Minimo) || regras.Pausas < 0 || regras.Pausas > 1200 {
		return regras, errInvalido
	}
	// Um PUT parcial não pode desativar opções que o administrador não enviou.
	var recebido, esperado map[string]any
	completo, err := json.Marshal(regras)
	if err != nil {
		return regras, err
	}
	if json.Unmarshal(raw, &recebido) != nil || json.Unmarshal(completo, &esperado) != nil || !maps.Equal(recebido, esperado) {
		return regras, errInvalido
	}
	return regras, nil
}

func registrarMatriculas(mux *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}"
	const movimentos = base + "/assinaturas/{assinaturaId}/movimentos"
	equipe := []string{"admin", "recepcao"}
	registrar(mux, "GET "+base+"/matriculas/regras", db, equipe, func(_ http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		regras, err := regrasDoEspaco(r, db, a)
		return regras, 200, err
	})
	registrar(mux, "PUT "+base+"/matriculas/regras", db, []string{"admin"}, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		var raw json.RawMessage
		if !web.Decode(w, r, &raw) {
			return nil, 0, errCorpo
		}
		regras, err := validarRegras(raw)
		if err != nil {
			return nil, 0, err
		}
		_, err = db.ExecContext(r.Context(), `INSERT INTO regras_matricula (academia_id,regras) VALUES($1,$2)
   ON CONFLICT (academia_id) DO UPDATE SET regras=excluded.regras`, a, string(raw))
		return regras, 200, err
	})
	registrar(mux, "GET "+movimentos, db, equipe, func(w http.ResponseWriter, r *http.Request, a, _ int64) (any, int, error) {
		id, err := pathID(r, "assinaturaId")
		if err != nil {
			return nil, 0, err
		}
		return historicoMatricula(w, r, db, a, id)
	})
	for rota, confirmar := range map[string]bool{movimentos: true, movimentos + "/previsao": false} {
		registrar(mux, "POST "+rota, db, equipe, func(w http.ResponseWriter, r *http.Request, a, u int64) (any, int, error) {
			id, err := pathID(r, "assinaturaId")
			if err != nil {
				return nil, 0, err
			}
			var p pedidoMatricula
			if !web.Decode(w, r, &p) {
				return nil, 0, errCorpo
			}
			p.Motivo = strings.TrimSpace(p.Motivo)
			if !p.valido() || confirmar != (len(p.Revisao) == 64) || !confirmar && p.Revisao != "" {
				return nil, 0, errInvalido
			}
			return movimentar(r, db, a, u, id, p)
		})
	}
}

func historicoMatricula(w http.ResponseWriter, r *http.Request, db *sql.DB, a, id int64) (any, int, error) {
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return nil, 0, errCorpo
	}
	var resultado json.RawMessage
	err := db.QueryRowContext(r.Context(), `WITH historico AS (
   SELECT m.id,m.acao,m.registrado_em AS "registradoEm",m.autor_id AS "autorId",s.nome AS autor,m.motivo,m.detalhe,
   m.fim_anterior AS "fimAnterior",m.fim,m.retorno,m.retomada
   FROM movimentos_matricula m LEFT JOIN perfis_sociais s ON (s.academia_id,s.usuario_id)=(m.academia_id,m.autor_id)
   WHERE m.academia_id=$1 AND m.assinatura_id=$2)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_strip_nulls(to_jsonb(t)) ORDER BY id DESC)
 FROM (SELECT * FROM historico ORDER BY id DESC LIMIT $3 OFFSET $4) t),'[]'::jsonb),'total',(SELECT count(*) FROM historico))
 FROM assinaturas WHERE academia_id=$1 AND id=$2`, a, id, size, page*size).Scan(&resultado)
	return resultado, 200, err
}
