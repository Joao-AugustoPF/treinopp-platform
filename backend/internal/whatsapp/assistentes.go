package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/web"
)

type regrasAssistente struct {
	Recepcao       string `json:"recepcao"`
	Treino         string `json:"treino"`
	Agenda         string `json:"agenda"`
	Acompanhamento string `json:"acompanhamento"`
	Retencao       string `json:"retencao"`
	Dias           int    `json:"dias"`
	Memoria        bool   `json:"memoria"`
	Rascunhos      bool   `json:"rascunhos"`
}

type assistente struct {
	Ativo  bool             `json:"ativo"`
	Versao int              `json:"versao"`
	Agente string           `json:"agente"`
	Regras regrasAssistente `json:"regras"`
}

func (p assistente) valido() bool {
	if p.Versao < 0 || p.Regras.Dias < 2 || p.Regras.Dias > 90 || p.Regras.Retencao == "automatico" {
		return false
	}
	for _, modo := range []string{p.Regras.Recepcao, p.Regras.Treino, p.Regras.Agenda, p.Regras.Acompanhamento, p.Regras.Retencao} {
		if modo != "automatico" && modo != "revisar" && modo != "humano" {
			return false
		}
	}
	return true
}

func consultarAssistente(ctx context.Context, db *sql.DB, a, u int64) (assistente, error) {
	var p assistente
	var raw []byte
	err := db.QueryRowContext(ctx, `SELECT ativo,versao,coalesce(agente_id::text,''),regras FROM wa_assistentes WHERE academia_id=$1 AND usuario_id=$2`, a, u).Scan(&p.Ativo, &p.Versao, &p.Agente, &raw)
	if errors.Is(err, sql.ErrNoRows) {
		p.Regras = regrasAssistente{Recepcao: "revisar", Treino: "revisar", Agenda: "revisar", Acompanhamento: "revisar", Retencao: "revisar", Dias: 7}
		return p, nil
	}
	if err == nil {
		err = json.Unmarshal(raw, &p.Regras)
	}
	return p, err
}

func salvarAssistente(ctx context.Context, db *sql.DB, a, u int64, p assistente) (assistente, error) {
	if !p.valido() {
		return p, errDados
	}
	if _, err := ia.CarregarAtendimento(ctx, db, a, u, p.Agente); err != nil {
		if errors.Is(err, ia.ErrEntrada) {
			return p, errDados
		}
		if errors.Is(err, ia.ErrAcesso) {
			return p, errAcesso
		}
		return p, err
	}
	raw, err := json.Marshal(p.Regras)
	if err != nil {
		return p, err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return p, err
	}
	defer tx.Rollback()
	if p.Versao == 0 {
		err = tx.QueryRowContext(ctx, `INSERT INTO wa_assistentes (academia_id,usuario_id,ativo,agente_id,regras)
  VALUES($1,$2,$3,nullif($4,'')::uuid,$5) ON CONFLICT DO NOTHING RETURNING versao`, a, u, p.Ativo, p.Agente, raw).Scan(&p.Versao)
	} else {
		err = tx.QueryRowContext(ctx, `UPDATE wa_assistentes SET ativo=$3,agente_id=nullif($4,'')::uuid,regras=$5,versao=versao+1,alterada_em=clock_timestamp()
  WHERE academia_id=$1 AND usuario_id=$2 AND versao=$6 RETURNING versao`, a, u, p.Ativo, p.Agente, raw, p.Versao).Scan(&p.Versao)
	}
	if errors.Is(err, sql.ErrNoRows) {
		return p, errConflito
	}
	if err != nil {
		return p, err
	}
	if !p.Regras.Memoria {
		if _, err = tx.ExecContext(ctx, "DELETE FROM wa_memorias WHERE academia_id=$1 AND usuario_id=$2", a, u); err != nil {
			return p, err
		}
	}
	_, err = tx.ExecContext(ctx, `UPDATE wa_acoes_agente SET estado=CASE WHEN estado='revisar' THEN 'humano' ELSE 'superada' END,resposta='',dados='{}'
 WHERE academia_id=$1 AND usuario_id=$2 AND versao<>$3 AND estado IN ('fila','revisar')`, a, u, p.Versao)
	if err != nil {
		return p, err
	}
	return p, tx.Commit()
}

type acaoPainel struct {
	ID          int64     `json:"id"`
	Conversa    int64     `json:"conversaId"`
	Aluno       *int64    `json:"alunoId,omitempty"`
	Nome        string    `json:"nome"`
	Estado      string    `json:"estado"`
	Categoria   string    `json:"categoria"`
	Titulo      string    `json:"titulo"`
	Resposta    string    `json:"resposta"`
	Quando      time.Time `json:"quando"`
	Memoria     string    `json:"memoria"`
	PodeEnviar  bool      `json:"podeEnviar"`
	Confirmacao bool      `json:"confirmacao"`
}
type painelAssistentes struct {
	Configuracao assistente   `json:"configuracao"`
	Acoes        []acaoPainel `json:"acoes"`
	Visitas      []visita     `json:"visitas"`
	Conectado    bool         `json:"conectado"`
	Pendentes    int          `json:"pendentes"`
	Enviadas     int          `json:"enviadas"`
	Contatos     int          `json:"contatos"`
}

func lerPainel(ctx context.Context, db *sql.DB, a, u int64) (painelAssistentes, error) {
	p := painelAssistentes{Acoes: []acaoPainel{}, Visitas: []visita{}}
	var err error
	if p.Configuracao, err = consultarAssistente(ctx, db, a, u); err != nil {
		return p, err
	}
	err = db.QueryRowContext(ctx, `WITH hoje AS (SELECT (now() AT TIME ZONE fuso)::date AT TIME ZONE fuso AS inicio FROM academias WHERE id=$1)
 SELECT EXISTS(SELECT 1 FROM wa_canais WHERE academia_id=$1 AND ativo AND (provedor='oficial' OR evolution_estado='conectado')),
 count(*) FILTER (WHERE estado IN ('revisar','humano','falha')),
 count(*) FILTER (WHERE estado='enviada' AND atualizada_em>=hoje.inicio),
 count(DISTINCT c.conversa_id) FILTER (WHERE criada_em>=hoje.inicio)
 FROM wa_acoes_agente q JOIN wa_contexto_assistentes c USING(academia_id,usuario_id,conversa_id), hoje
 WHERE q.academia_id=$1 AND q.usuario_id=$2`, a, u).Scan(&p.Conectado, &p.Pendentes, &p.Enviadas, &p.Contatos)
	if err != nil {
		return p, err
	}
	rows, err := db.QueryContext(ctx, `SELECT q.id,c.conversa_id,c.aluno_id,coalesce(al.nome,'Visitante '||c.conversa_id),q.estado,q.categoria,q.titulo,q.resposta,q.criada_em,
 CASE WHEN c.consentido AND c.pode_treinar THEN coalesce(m.turno,'') ELSE '' END,CASE WHEN c.consentido AND c.pode_treinar THEN coalesce(m.retorno,'') ELSE '' END,
 coalesce(c.ativo AND c.pode_responder AND c.versao=q.versao AND c.geracao=q.geracao AND q.estado='revisar'
 AND (NOT (q.dados ? 'privado') OR c.pode_treinar AND c.consentido)
 AND q.mensagem_id=(SELECT id FROM wa_mensagens WHERE academia_id=q.academia_id AND conversa_id=q.conversa_id AND direcao='entrada' ORDER BY ocorrida_em DESC,id DESC LIMIT 1),false),
 q.dados ? 'marcar'
 FROM wa_acoes_agente q JOIN wa_contexto_assistentes c USING(academia_id,usuario_id,conversa_id)
 LEFT JOIN alunos al ON al.academia_id=c.academia_id AND al.id=c.aluno_id
 LEFT JOIN wa_memorias m ON m.academia_id=c.academia_id AND m.usuario_id=c.usuario_id AND m.aluno_id=c.aluno_id
 WHERE q.academia_id=$1 AND q.usuario_id=$2 AND q.estado IN ('revisar','humano','falha','enviada','resolvida')
 ORDER BY CASE WHEN q.estado IN ('enviada','resolvida') THEN 3 WHEN q.categoria='sensivel' THEN 0 WHEN q.estado='falha' OR q.categoria='retencao' THEN 1 ELSE 2 END,q.id DESC LIMIT 80`, a, u)
	if err != nil {
		return p, err
	}
	defer rows.Close()
	for rows.Next() {
		var item acaoPainel
		var m memoria
		if err = rows.Scan(&item.ID, &item.Conversa, &item.Aluno, &item.Nome, &item.Estado, &item.Categoria, &item.Titulo, &item.Resposta, &item.Quando, &m.Turno, &m.Retorno, &item.PodeEnviar, &item.Confirmacao); err != nil {
			return p, err
		}
		item.Memoria = m.resumo()
		if !item.PodeEnviar {
			item.Resposta = ""
		}
		p.Acoes = append(p.Acoes, item)
	}
	if err = rows.Err(); err != nil {
		return p, err
	}
	p.Visitas, err = listarVisitas(ctx, db, a, u)
	return p, err
}

func (s *Servico) RegistrarAssistentes(mux *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}/whatsapp/assistentes"
	atender := func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db, "admin", "treinador", "recepcao")
		if !ok {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == "PUT" {
			var p assistente
			if !web.Decode(w, r, &p) {
				return
			}
			valor, err := salvarAssistente(r.Context(), db, a, u, p)
			if err != nil {
				responder(w, err)
				return
			}
			web.JSON(w, 200, valor)
			return
		}
		if r.Method == "POST" {
			var b decisao
			if !web.Decode(w, r, &b) {
				return
			}
			id, err := strconv.ParseInt(r.PathValue("acaoId"), 10, 64)
			if err != nil || id < 1 {
				responder(w, errDados)
				return
			}
			if err = s.decidirAcao(r.Context(), db, a, u, id, b); err != nil {
				responder(w, err)
				return
			}
			w.WriteHeader(204)
			return
		}
		if r.Method == "DELETE" {
			id, err := strconv.ParseInt(r.PathValue("visitaId"), 10, 64)
			if err != nil || id < 1 {
				responder(w, errDados)
				return
			}
			if err = cancelarVisita(r.Context(), db, a, u, id); err != nil {
				responder(w, err)
				return
			}
			w.WriteHeader(204)
			return
		}
		v, err := lerPainel(r.Context(), db, a, u)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, v)
	}
	mux.HandleFunc("GET "+base, atender)
	mux.HandleFunc("PUT "+base, atender)
	mux.HandleFunc("POST "+base+"/acoes/{acaoId}", atender)
	mux.HandleFunc("DELETE "+base+"/visitas/{visitaId}", atender)
	registrarTreinosCurtos(mux, db)
}
