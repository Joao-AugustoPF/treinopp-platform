package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"treinopp/backend/internal/ia"
)

func receberAgente(ctx context.Context, tx *sql.Tx, a, c int64, provedor, texto string) error {
	// A confirmação do webhook não aguarda o modelo ou a saída do WhatsApp.
	// Uma segunda mensagem rápida não deve apagar um pedido de ajuda.
	estado, categoria, titulo := "fila", "", ""
	if p, ok := encaminhamento(texto); ok {
		estado, categoria, titulo = p.modo, p.categoria, p.titulo
	}
	_, err := tx.ExecContext(ctx, `INSERT INTO wa_acoes_agente(academia_id,usuario_id,conversa_id,mensagem_id,versao,geracao,origem,chave,estado,categoria,titulo)
 SELECT c.academia_id,c.usuario_id,c.conversa_id,m.id,c.versao,c.geracao,'entrada','entrada:'||m.id,$4,$5,$6
 FROM wa_contexto_assistentes c JOIN wa_mensagens m USING(academia_id,conversa_id)
 WHERE c.academia_id=$1 AND c.conversa_id=$2 AND m.provedor_id=$3 AND m.ocorrida_em=c.ultima_entrada
 AND c.ativo AND c.pode_responder AND m.direcao='entrada'
 ON CONFLICT DO NOTHING`, a, c, provedor, estado, categoria, titulo)
	return err
}

type evento struct {
	id, a, u, c, m, aluno           int64
	origem, chave, entrada, agente  string
	consentido, podeTreinar, gestao bool
	treinador                       int64
	regras                          regrasAssistente
	memoria                         memoria
}

type dadosAcao struct {
	Convite        bool         `json:"convite,omitempty"`
	Duracao        int          `json:"duracao,omitempty"`
	Privado        bool         `json:"privado,omitempty"`
	Video          int64        `json:"video,omitempty"`
	Material       string       `json:"material,omitempty"`
	VersaoMaterial int          `json:"versaoMaterial,omitempty"`
	Treino         int64        `json:"treino,omitempty"`
	VersaoTreino   *time.Time   `json:"versaoTreino,omitempty"`
	Horarios       *oferta      `json:"horarios,omitempty"`
	Marcar         *agendamento `json:"marcar,omitempty"`
	Reserva        int64        `json:"reserva,omitempty"`
}
type proposta struct {
	categoria, titulo, texto, modo string
	dados                          dadosAcao
}

func humano(categoria, titulo string) proposta {
	return proposta{categoria: categoria, titulo: titulo, modo: "humano"}
}
func resposta(categoria, titulo, texto, modo string) proposta {
	if modo == "humano" || !textoValido(texto) {
		return humano(categoria, titulo)
	}
	return proposta{categoria: categoria, titulo: titulo, texto: texto, modo: modo}
}

func buscarEvento(ctx context.Context, db *sql.DB, id int64) (evento, error) {
	e := evento{id: id}
	var raw []byte
	err := db.QueryRowContext(ctx, `SELECT q.academia_id,q.usuario_id,q.conversa_id,q.mensagem_id,coalesce(c.aluno_id,0),q.origem,q.chave,m.conteudo,
 coalesce(c.agente_id::text,''),c.consentido,coalesce(c.pode_treinar,false),c.gestao,coalesce(c.treinador_id,0),c.regras,
 coalesce(mem.turno,''),coalesce(mem.retorno,'')
 FROM wa_acoes_agente q JOIN wa_contexto_assistentes c USING(academia_id,usuario_id,conversa_id,versao,geracao)
 JOIN wa_mensagens m ON m.academia_id=q.academia_id AND m.conversa_id=q.conversa_id AND m.id=q.mensagem_id
 LEFT JOIN wa_memorias mem ON mem.academia_id=c.academia_id AND mem.usuario_id=c.usuario_id AND mem.aluno_id=c.aluno_id
 WHERE q.id=$1 AND c.ativo AND c.pode_responder AND q.estado='processando'
 AND q.mensagem_id=(SELECT id FROM wa_mensagens WHERE academia_id=q.academia_id AND conversa_id=q.conversa_id AND direcao='entrada' ORDER BY ocorrida_em DESC,id DESC LIMIT 1)
 AND NOT EXISTS(SELECT 1 FROM wa_mensagens s WHERE s.academia_id=q.academia_id AND s.conversa_id=q.conversa_id AND s.direcao='saida' AND s.id>q.mensagem_id AND q.origem='entrada' AND s.estado<>'falha')`, id).Scan(&e.a, &e.u, &e.c, &e.m, &e.aluno, &e.origem, &e.chave, &e.entrada, &e.agente, &e.consentido, &e.podeTreinar, &e.gestao, &e.treinador, &raw, &e.memoria.Turno, &e.memoria.Retorno)
	if err != nil {
		return e, err
	}
	err = json.Unmarshal(raw, &e.regras)
	if !e.privado() || !e.regras.Memoria {
		e.memoria = memoria{}
	}
	return e, err
}

func (e evento) privado() bool { return e.aluno > 0 && e.consentido && e.podeTreinar }

func (s *Servico) ProcessarAssistentes(ctx context.Context, db *sql.DB, inteligencia *ia.Servico) (int, error) {
	// Depois de uma interrupção o atendente confere o histórico. Nunca repita um envio incerto.
	_, err := db.ExecContext(ctx, `UPDATE wa_acoes_agente SET estado='falha',titulo='Confira a conversa antes de continuar',resposta=''
 WHERE estado IN ('processando','enviando') AND atualizada_em<now()-interval '5 minutes'`)
	if err != nil {
		return 0, err
	}
	for n := 0; n < 12; n++ {
		var id int64
		err = db.QueryRowContext(ctx, `WITH proxima AS (
   SELECT id FROM wa_acoes_agente q WHERE estado='fila' AND NOT EXISTS(
    SELECT 1 FROM wa_acoes_agente x WHERE x.academia_id=q.academia_id AND x.conversa_id=q.conversa_id
    AND (x.estado IN ('processando','enviando') OR (x.estado='fila' AND x.id<q.id)))
   ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1
  ) UPDATE wa_acoes_agente SET estado='processando',atualizada_em=clock_timestamp()
  WHERE id=(SELECT id FROM proxima) RETURNING id`).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			return n, nil
		}
		if err != nil {
			return n, err
		}
		if err = s.processarEvento(ctx, db, inteligencia, id); err != nil {
			if _, falha := db.ExecContext(ctx, `UPDATE wa_acoes_agente SET estado='falha',titulo='Confira a conversa antes de continuar',resposta='' WHERE id=$1 AND estado IN ('processando','enviando')`, id); falha != nil {
				return n, falha
			}
			if !errors.Is(err, errConflito) && !errors.Is(err, errRecusado) && !errors.Is(err, ErrEnvioIncerto) {
				return n, err
			}
		}
	}
	return 12, nil
}

func (s *Servico) processarEvento(ctx context.Context, db *sql.DB, inteligencia *ia.Servico, id int64) error {
	e, err := buscarEvento(ctx, db, id)
	if errors.Is(err, sql.ErrNoRows) {
		_, err = db.ExecContext(ctx, "UPDATE wa_acoes_agente SET estado='superada' WHERE id=$1", id)
		return err
	}
	if err != nil {
		return err
	}
	p, err := e.preparar(ctx, db, inteligencia)
	if err != nil {
		return err
	}
	dados, err := json.Marshal(p.dados)
	if err != nil {
		return err
	}
	estado := p.modo
	if estado == "automatico" {
		estado = "revisar"
	}
	if estado == "humano" {
		p.texto = ""
	}
	res, err := db.ExecContext(ctx, `UPDATE wa_acoes_agente q SET estado=$2,categoria=$3,titulo=$4,resposta=$5,dados=$6,atualizada_em=clock_timestamp()
 WHERE id=$1 AND estado='processando' AND EXISTS(SELECT 1 FROM wa_contexto_assistentes c
 WHERE c.academia_id=q.academia_id AND c.conversa_id=q.conversa_id AND c.usuario_id=q.usuario_id AND c.versao=q.versao AND c.ativo AND c.geracao=q.geracao)`, id, estado, p.categoria, p.titulo, p.texto, dados)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return errConflito
	}
	if p.modo == "automatico" {
		err = s.decidirAcao(ctx, db, e.a, e.u, id, decisao{Acao: "aprovar"})
		if errors.Is(err, errConflito) || errors.Is(err, errIndisponivel) {
			_, err = db.ExecContext(ctx, `UPDATE wa_acoes_agente SET estado='humano',resposta='',titulo='Conferir disponibilidade antes de responder' WHERE id=$1 AND estado='revisar'`, id)
		}
		return err
	}
	return nil
}

type memoria struct{ Turno, Retorno string }

func (m memoria) resumo() string {
	var dados []string
	if m.Turno != "" {
		dados = append(dados, "Prefere "+strings.Replace(m.Turno, "manha", "manhã", 1))
	}
	if m.Retorno != "" {
		dados = append(dados, "Último treino "+map[string]string{"facil": "fácil", "bom": "bom", "dificil": "difícil"}[m.Retorno])
	}
	return strings.Join(dados, " · ")
}

func (e evento) lembrar(ctx context.Context, db *sql.DB, turno, retorno string) error {
	if !e.privado() || !e.regras.Memoria || turno == "" && retorno == "" {
		return nil
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Uma revogação pode ter chegado desde a leitura do evento. Serializar com
	// SAIR e o consentimento antes de revalidar evita recriar uma memória apagada.
	if _, err = tx.ExecContext(ctx, `SELECT wa_travar_contato(academia_id,telefone) FROM wa_conversas WHERE academia_id=$1 AND id=$2`, e.a, e.c); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `SELECT 1 FROM wa_assistentes WHERE academia_id=$1 AND usuario_id=$2 FOR SHARE`, e.a, e.u); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO wa_memorias(academia_id,usuario_id,aluno_id,turno,retorno)
 SELECT c.academia_id,c.usuario_id,c.aluno_id,$2,$3 FROM wa_acoes_agente q JOIN wa_contexto_assistentes c USING(academia_id,usuario_id,conversa_id,versao,geracao)
 WHERE q.id=$1 AND c.ativo AND c.pode_responder AND c.regras->>'memoria'='true' AND c.consentido AND c.pode_treinar
 ON CONFLICT(academia_id,usuario_id,aluno_id) DO UPDATE SET turno=coalesce(nullif(excluded.turno,''),wa_memorias.turno),
 retorno=coalesce(nullif(excluded.retorno,''),wa_memorias.retorno),atualizada_em=clock_timestamp()`, e.id, turno, retorno)
	if err != nil {
		return err
	}
	return tx.Commit()
}

func chaveAgente(id int64) string { return fmt.Sprintf("agente:%d", id) }
