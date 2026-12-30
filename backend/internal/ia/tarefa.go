package ia

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"treinopp/backend/internal/web"
)

type agente struct {
	Nome       string   `json:"nome"`
	Instrucoes string   `json:"instrucoes"`
	Fontes     []string `json:"fontes"`
}

func (a agente) valido() bool {
	if !textoChat(a.Nome, 48) || !textoChat(a.Instrucoes, 800) || a.Fontes == nil || len(a.Fontes) > 2 {
		return false
	}
	for i, f := range a.Fontes {
		if (f != "aulas" && f != "planos") || (i == 1 && f == a.Fontes[0]) {
			return false
		}
	}
	return true
}

type perfilAgente struct {
	ID     string `json:"id"`
	Versao int    `json:"versao"`
	Perfil agente `json:"perfil"`
}
type ordem struct {
	Titulo string `json:"titulo"`
	Pedido string `json:"pedido"`
	Agente agente `json:"agente"`
}

func (o ordem) valida() bool {
	return textoChat(o.Titulo, 100) && textoChat(o.Pedido, 1800) && o.Agente.valido()
}

type entrega struct {
	Texto    string      `json:"texto"`
	Fontes   []fonteChat `json:"fontes"`
	Ajuste   string      `json:"ajuste"`
	CriadaEm time.Time   `json:"criadaEm"`
}
type trabalho struct {
	ordem
	Ajuste   string    `json:"ajuste"`
	Falha    string    `json:"falha"`
	Entregas []entrega `json:"entregas"`
}
type tarefa struct {
	ID           string    `json:"id"`
	Versao       int       `json:"versao"`
	Estado       string    `json:"estado"`
	AtualizadaEm time.Time `json:"atualizadaEm"`
	Trabalho     trabalho  `json:"trabalho"`
}

type mudanca struct {
	Versao int    `json:"versao"`
	Acao   string `json:"acao"`
	Texto  string `json:"texto"`
	Ordem  *ordem `json:"ordem"`
}

var conflitoTarefa = errors.New("estado da tarefa alterado")
var identificador = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)

func (t *tarefa) mudar(m mudanca) error {
	tr := &t.Trabalho
	if t.Versao != m.Versao || t.Estado == "gerando" || t.Estado == "arquivada" {
		return conflitoTarefa
	}
	if (m.Acao == "editar") != (m.Ordem != nil) || (m.Texto != "" && m.Acao != "ajustar" && m.Acao != "concluir") {
		return ErrEntrada
	}
	switch m.Acao {
	case "editar":
		if t.Estado != "pendente" && t.Estado != "falha" {
			return conflitoTarefa
		}
		if !m.Ordem.valida() {
			return ErrEntrada
		}
		tr.ordem = *m.Ordem
		tr.Ajuste = ""
		t.Estado = "pendente"
	case "executar":
		if t.Estado != "pendente" && t.Estado != "falha" {
			return conflitoTarefa
		}
		t.Estado = "fila"
	case "retirar":
		if t.Estado != "fila" {
			return conflitoTarefa
		}
		t.Estado = "pendente"
		if len(tr.Entregas) > 0 {
			t.Estado = "revisar"
		}
		tr.Ajuste = ""
	case "ajustar":
		if t.Estado != "revisar" {
			return conflitoTarefa
		}
		if !textoChat(m.Texto, 800) {
			return ErrEntrada
		}
		tr.Ajuste = strings.TrimSpace(m.Texto)
		t.Estado = "fila"
	case "concluir":
		if t.Estado != "revisar" || len(tr.Entregas) == 0 {
			return conflitoTarefa
		}
		if m.Texto != "" {
			if !textoChat(m.Texto, 4000) {
				return ErrEntrada
			}
			tr.Entregas[len(tr.Entregas)-1].Texto = strings.TrimSpace(m.Texto)
		}
		t.Estado = "concluida"
	case "reabrir":
		if t.Estado != "concluida" && t.Estado != "falha" {
			return conflitoTarefa
		}
		if len(tr.Entregas) == 0 {
			return conflitoTarefa
		}
		t.Estado = "revisar"
		tr.Ajuste = ""
	case "arquivar":
		if t.Estado == "fila" {
			return conflitoTarefa
		}
		t.Estado = "arquivada"
	default:
		return ErrEntrada
	}
	tr.Falha = ""
	return nil
}

func lerTarefa(row interface{ Scan(...any) error }) (t tarefa, err error) {
	var raw []byte
	if err = row.Scan(&t.ID, &t.Versao, &t.Estado, &t.AtualizadaEm, &raw); err == nil {
		err = json.Unmarshal(raw, &t.Trabalho)
	}
	return
}

const camposTarefa = `id,versao,estado,atualizada_em,trabalho`

func salvarTarefa(ctx context.Context, db *sql.DB, a, u int64, t tarefa) (tarefa, error) {
	raw, err := json.Marshal(t.Trabalho)
	if err != nil {
		return tarefa{}, err
	}
	result, err := lerTarefa(db.QueryRowContext(ctx, `UPDATE ia_tarefas SET estado=$4,trabalho=$5,versao=versao+1,atualizada_em=clock_timestamp()
 WHERE academia_id=$1 AND usuario_id=$2 AND id=$3 AND versao=$6 RETURNING `+camposTarefa, a, u, t.ID, t.Estado, raw, t.Versao))
	if errors.Is(err, sql.ErrNoRows) {
		err = conflitoTarefa
	}
	return result, err
}

func respostaMesa(w http.ResponseWriter, valor any, err error) {
	switch {
	case err == nil:
		web.JSON(w, 200, valor)
	case errors.Is(err, sql.ErrNoRows):
		web.Error(w, 404, "nao_encontrado", "Registro não encontrado.")
	case errors.Is(err, conflitoTarefa):
		web.Error(w, 409, "versao_alterada", "O quadro mudou. Atualize e confira o registro.")
	default:
		ErroHTTP(w, err)
	}
}
