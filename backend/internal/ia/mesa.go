package ia

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"

	"treinopp/backend/internal/web"
)

type mesa struct {
	Agentes      []perfilAgente `json:"agentes"`
	Tarefas      []tarefa       `json:"tarefas"`
	AulasHoje    int            `json:"aulasHoje"`
	PlanosAtivos int            `json:"planosAtivos"`
}

func consultarMesa(ctx context.Context, db *sql.DB, a, u int64) (mesa, error) {
	m := mesa{Agentes: []perfilAgente{}, Tarefas: []tarefa{}}
	err := db.QueryRowContext(ctx, `SELECT
 (SELECT count(*) FROM aulas c WHERE c.academia_id=e.id AND c.status IN ('scheduled','confirmed')
 AND c.inicio>=now() AND (c.inicio AT TIME ZONE e.fuso)::date=(now() AT TIME ZONE e.fuso)::date),
 (SELECT count(*) FROM planos p WHERE p.academia_id=e.id AND p.ativo)
 FROM academias e WHERE e.id=$1`, a).Scan(&m.AulasHoje, &m.PlanosAtivos)
	if err != nil {
		return m, err
	}
	agentes, err := db.QueryContext(ctx, `SELECT id,versao,perfil FROM ia_agentes WHERE academia_id=$1 AND usuario_id=$2 ORDER BY perfil->>'nome',id`, a, u)
	if err != nil {
		return m, err
	}
	defer agentes.Close()
	for agentes.Next() {
		p, err := lerAgente(agentes)
		if err != nil {
			return m, err
		}
		m.Agentes = append(m.Agentes, p)
	}
	if err := agentes.Err(); err != nil {
		return m, err
	}
	tarefas, err := db.QueryContext(ctx, "SELECT "+camposTarefa+` FROM ia_tarefas WHERE academia_id=$1 AND usuario_id=$2 AND estado<>'arquivada' ORDER BY atualizada_em DESC,id`, a, u)
	if err != nil {
		return m, err
	}
	defer tarefas.Close()
	for tarefas.Next() {
		t, err := lerTarefa(tarefas)
		if err != nil {
			return m, err
		}
		m.Tarefas = append(m.Tarefas, t)
	}
	return m, tarefas.Err()
}
func lerAgente(row interface{ Scan(...any) error }) (p perfilAgente, err error) {
	var raw []byte
	if err = row.Scan(&p.ID, &p.Versao, &raw); err == nil {
		err = json.Unmarshal(raw, &p.Perfil)
	}
	return
}
func salvarAgente(ctx context.Context, db *sql.DB, a, u int64, p perfilAgente) (perfilAgente, error) {
	if p.Versao < 0 || !p.Perfil.valido() {
		return perfilAgente{}, ErrEntrada
	}
	if _, err := autorizarFontes(ctx, db, a, u, p.Perfil.Fontes); err != nil {
		return perfilAgente{}, err
	}
	raw, err := json.Marshal(p.Perfil)
	if err != nil {
		return perfilAgente{}, err
	}
	var row *sql.Row
	if p.Versao == 0 {
		row = db.QueryRowContext(ctx, `INSERT INTO ia_agentes (academia_id,usuario_id,id,perfil) VALUES ($1,$2,$3,$4)
   ON CONFLICT DO NOTHING RETURNING id,versao,perfil`, a, u, p.ID, raw)
	} else {
		row = db.QueryRowContext(ctx, `UPDATE ia_agentes SET perfil=$4,versao=versao+1
    WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND versao=$5 RETURNING id,versao,perfil`, a, u, p.ID, raw, p.Versao)
	}
	atual, err := lerAgente(row)
	if errors.Is(err, sql.ErrNoRows) {
		err = conflitoTarefa
	}
	return atual, err
}

func criarTarefa(ctx context.Context, db *sql.DB, a, u int64, id string, o ordem, executar bool) (tarefa, error) {
	if !o.valida() {
		return tarefa{}, ErrEntrada
	}
	if _, err := autorizarFontes(ctx, db, a, u, o.Agente.Fontes); err != nil {
		return tarefa{}, err
	}
	tr := trabalho{ordem: o, Entregas: []entrega{}}
	raw, err := json.Marshal(tr)
	if err != nil {
		return tarefa{}, err
	}
	estado := "pendente"
	if executar {
		estado = "fila"
	}
	t, err := lerTarefa(db.QueryRowContext(ctx, `INSERT INTO ia_tarefas (academia_id,usuario_id,id,estado,trabalho)
 VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING `+camposTarefa, a, u, id, estado, raw))
	if errors.Is(err, sql.ErrNoRows) {
		err = conflitoTarefa
	}
	return t, err
}

// A rotina também confere a autorização e reserva a cota no momento da geração.
func (s *Servico) validarFila(ctx context.Context, db *sql.DB, a int64) error {
	var ligado bool
	if db.QueryRowContext(ctx, "SELECT EXISTS (SELECT 1 FROM ia_configuracoes WHERE academia_id=$1 AND chat)", a).Scan(&ligado) != nil {
		return ErrInterno
	}
	if !ligado {
		return ErrDesabilitada
	}
	cfg, uso, err := consultar(ctx, db, a)
	if err != nil {
		return err
	}
	local, _, err := s.local(ctx, db, a)
	if err != nil {
		return err
	}
	if !local.provedores[cfg.Provedor].disponivel() {
		return ErrIndisponivel
	}
	if uso >= s.limite {
		return ErrCota
	}
	return nil
}

func (s *Servico) registrarMesa(mux *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}/ia"
	registrar := func(rota string, fn func(http.ResponseWriter, *http.Request, int64, int64)) {
		mux.HandleFunc(rota, func(w http.ResponseWriter, r *http.Request) {
			a, u, ok := acessoEquipe(w, r, db, false)
			if !ok {
				return
			}
			w.Header().Set("Cache-Control", "no-store")
			if r.Method != "GET" && !identificador.MatchString(r.PathValue("codigo")) {
				ErroHTTP(w, ErrEntrada)
				return
			}
			fn(w, r, a, u)
		})
	}
	registrar("GET "+base+"/materiais", listarMateriais(db))
	registrar("PUT "+base+"/materiais/{codigo}", gravarMaterial(db))
	registrar("POST "+base+"/materiais/{codigo}/remover", removerMaterial(db))
	registrar("GET "+base+"/mesa", func(w http.ResponseWriter, r *http.Request, a, u int64) {
		m, err := consultarMesa(r.Context(), db, a, u)
		respostaMesa(w, m, err)
	})
	registrar("PUT "+base+"/agentes/{codigo}", func(w http.ResponseWriter, r *http.Request, a, u int64) {
		var b struct {
			Versao *int   `json:"versao"`
			Perfil agente `json:"perfil"`
		}
		if !web.Decode(w, r, &b) {
			return
		}
		if b.Versao == nil {
			ErroHTTP(w, ErrEntrada)
			return
		}
		p, err := salvarAgente(r.Context(), db, a, u, perfilAgente{r.PathValue("codigo"), *b.Versao, b.Perfil})
		respostaMesa(w, p, err)
	})
	registrar("DELETE "+base+"/agentes/{codigo}", func(w http.ResponseWriter, r *http.Request, a, u int64) {
		var id string
		err := db.QueryRowContext(r.Context(), `DELETE FROM ia_agentes WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 RETURNING id`, a, u, r.PathValue("codigo")).Scan(&id)
		if err != nil {
			respostaMesa(w, nil, err)
			return
		}
		w.WriteHeader(204)
	})
	registrar("PUT "+base+"/tarefas/{codigo}", func(w http.ResponseWriter, r *http.Request, a, u int64) {
		var b struct {
			Ordem    ordem `json:"ordem"`
			Executar *bool `json:"executar"`
		}
		if !web.Decode(w, r, &b) {
			return
		}
		if b.Executar == nil {
			ErroHTTP(w, ErrEntrada)
			return
		}
		if *b.Executar {
			if err := s.validarFila(r.Context(), db, a); err != nil {
				ErroHTTP(w, err)
				return
			}
		}
		t, err := criarTarefa(r.Context(), db, a, u, r.PathValue("codigo"), b.Ordem, *b.Executar)
		respostaMesa(w, t, err)
	})
	registrar("PATCH "+base+"/tarefas/{codigo}", func(w http.ResponseWriter, r *http.Request, a, u int64) {
		var b mudanca
		if !web.Decode(w, r, &b) {
			return
		}
		if b.Versao < 1 {
			ErroHTTP(w, ErrEntrada)
			return
		}
		t, err := lerTarefa(db.QueryRowContext(r.Context(), "SELECT "+camposTarefa+" FROM ia_tarefas WHERE academia_id=$1 AND usuario_id=$2 AND id=$3", a, u, r.PathValue("codigo")))
		if err == nil {
			err = t.mudar(b)
		}
		if err == nil && (b.Acao == "editar" || t.Estado == "fila") {
			_, err = autorizarFontes(r.Context(), db, a, u, t.Trabalho.Agente.Fontes)
		}
		if err == nil && t.Estado == "fila" {
			err = s.validarFila(r.Context(), db, a)
		}
		if err == nil {
			t, err = salvarTarefa(r.Context(), db, a, u, t)
		}
		respostaMesa(w, t, err)
	})
}
