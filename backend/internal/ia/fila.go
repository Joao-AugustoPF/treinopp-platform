package ia

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"
)

// A reserva é confirmada antes do acesso ao provedor. Uma execução interrompida
// exige nova decisão do usuário, pois pode ter consumido cota.
func (s *Servico) ProcessarTarefas(ctx context.Context, db *sql.DB) (int, error) {
	_, err := db.ExecContext(ctx, `UPDATE ia_tarefas SET estado='falha',versao=versao+1,atualizada_em=clock_timestamp(),
 trabalho=jsonb_set(trabalho,'{falha}',to_jsonb('Execução interrompida. Confira a cota antes de repetir.'::text))
 WHERE estado='gerando' AND atualizada_em<now()-interval '3 minutes'`)
	if err != nil {
		return 0, err
	}
	for n := 0; n < 3; n++ {
		var a, u int64
		var t tarefa
		var raw []byte
		err := db.QueryRowContext(ctx, `WITH proxima AS (
 SELECT academia_id,usuario_id,id FROM ia_tarefas WHERE estado='fila' ORDER BY atualizada_em,id FOR UPDATE SKIP LOCKED LIMIT 1
 ) UPDATE ia_tarefas t SET estado='gerando', versao=versao+1,atualizada_em=clock_timestamp()
 FROM proxima p WHERE (t.academia_id,t.usuario_id,t.id)=(p.academia_id,p.usuario_id,p.id)
 RETURNING t.academia_id,t.usuario_id,t.id,t.versao,t.trabalho`).Scan(&a, &u, &t.ID, &t.Versao, &raw)
		if errors.Is(err, sql.ErrNoRows) {
			return n, nil
		}
		if err != nil {
			return n, err
		}
		if err = json.Unmarshal(raw, &t.Trabalho); err != nil {
			return n, err
		}
		resultado, err := s.produzir(ctx, db, a, u, t.Trabalho)
		if err != nil {
			t.Estado = "falha"
			t.Trabalho.Falha = motivoFalha(err)
		} else {
			t.Estado = "revisar"
			t.Trabalho.Entregas = append(t.Trabalho.Entregas, resultado)
			if len(t.Trabalho.Entregas) > 3 {
				t.Trabalho.Entregas = t.Trabalho.Entregas[1:]
			}
			t.Trabalho.Ajuste = ""
		}
		if _, err := salvarTarefa(ctx, db, a, u, t); err != nil {
			return n, err
		}
	}
	return 3, nil
}

func motivoFalha(err error) string {
	switch {
	case errors.Is(err, ErrCota):
		return "A cota diária acabou. Retome após a renovação."
	case errors.Is(err, ErrAcesso):
		return "O acesso a este espaço mudou."
	case errors.Is(err, ErrDesabilitada), errors.Is(err, ErrIndisponivel):
		return "Confira a conexão e a ativação do chat em Configurar assistente."
	case errors.Is(err, ErrEntrada):
		return "Revise a extensão do pedido, as instruções e as fontes."
	default:
		return "Não foi possível produzir o texto. Confira a cota, a chave e o modelo antes de repetir."
	}
}

func (s *Servico) produzir(ctx context.Context, db *sql.DB, a, u int64, tr trabalho) (entrega, error) {
	fontes, err := contextoChat(ctx, db, a, tr.Agente.Fontes)
	if err != nil {
		return entrega{}, err
	}
	var hoje string
	if db.QueryRowContext(ctx, `SELECT to_char(now() AT TIME ZONE fuso,'DD/MM/YYYY HH24:MI') FROM academias WHERE id=$1`, a).Scan(&hoje) != nil {
		return entrega{}, ErrInterno
	}
	var anterior string
	if tr.Ajuste != "" && len(tr.Entregas) > 0 {
		anterior = tr.Entregas[len(tr.Entregas)-1].Texto
	}
	dados, err := json.Marshal(struct {
		Papel       string      `json:"papel"`
		Orientacoes string      `json:"orientacoes"`
		Pedido      string      `json:"pedido"`
		Fontes      []fonteChat `json:"fontes"`
		Anterior    string      `json:"versaoAnterior,omitempty"`
		Ajuste      string      `json:"ajuste,omitempty"`
	}{tr.Agente.Nome, tr.Agente.Instrucoes, tr.Pedido, fontes, anterior, tr.Ajuste})
	if err != nil {
		return entrega{}, ErrInterno
	}
	const instrucao = instrucaoChat + " Execute o pedido no papel descrito pelas orientações do agente. Entregue o texto pronto para revisão humana. Havendo uma versão anterior, aplique o ajuste solicitado e preserve os demais pontos."
	texto, err := s.Gerar(ctx, db, a, u, "chat", instrucao+" Data e hora locais da academia: "+hoje+".", string(dados))
	if err != nil {
		return entrega{}, err
	}
	if !textoChat(texto, 4000) {
		return entrega{}, ErrProvedor
	}
	return entrega{Texto: texto, Fontes: fontes, Ajuste: tr.Ajuste, CriadaEm: time.Now().UTC()}, nil
}
