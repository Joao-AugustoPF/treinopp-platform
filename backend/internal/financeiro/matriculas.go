package financeiro

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
)

func papelMatricula(ctx context.Context, tx *sql.Tx, a, u int64) (string, error) {
	var papel string
	err := tx.QueryRowContext(ctx, `SELECT p.papel FROM vinculos v JOIN papeis_do_vinculo p USING (academia_id,usuario_id)
 WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo AND p.papel IN ('admin','recepcao')
 ORDER BY p.papel LIMIT 1 FOR SHARE OF v,p`, a, u).Scan(&papel)
	if errors.Is(err, sql.ErrNoRows) {
		return "", errProibido
	}
	return papel, err
}

func lerMatricula(ctx context.Context, tx *sql.Tx, a, id int64) (situacaoMatricula, error) {
	s := situacaoMatricula{contratoMatricula: contratoMatricula{Academia: a, ID: id}}
	// A mesma linha serializa emissão, recorrência, cancelamento e movimentação.
	err := tx.QueryRowContext(ctx, `SELECT aluno_id FROM assinaturas WHERE academia_id=$1 AND id=$2 FOR UPDATE`, a, id).Scan(&s.Aluno)
	if err != nil {
		return s, err
	}
	var vencimentos, emitidas []byte
	err = tx.QueryRowContext(ctx, `SELECT s.inicio::text,s.fim::text,s.plano_id,s.nome_plano,s.valor_centavos,s.condicoes,s.duracao_meses,
 (now() AT TIME ZONE a.fuso)::date::text,s.cancelada_em IS NOT NULL,
 coalesce(p.id,0),coalesce(p.acao,''),coalesce(p.retorno::text,''),coalesce(p.dia::text,''),
 to_json(coalesce(p.vencimentos_antes,s.vencimentos_ajustados)),h.ultimo,h.pausas,
 EXISTS(SELECT 1 FROM mp_recorrencias r WHERE r.academia_id=s.academia_id AND r.assinatura_id=s.id AND r.situacao<>'cancelada'),
 coalesce((SELECT json_agg(m.competencia ORDER BY m.competencia) FROM mensalidades m
  WHERE m.academia_id=s.academia_id AND m.aluno_id=s.aluno_id AND (m.assinatura_id=s.id
   OR m.competencia BETWEEN date_trunc('month',s.inicio)::date AND date_trunc('month',s.fim)::date)),'[]'),
 EXISTS(SELECT 1 FROM mensalidades m WHERE m.academia_id=s.academia_id AND m.aluno_id=s.aluno_id
  AND m.vencimento<(now() AT TIME ZONE a.fuso)::date AND NOT EXISTS
  (SELECT 1 FROM pagamentos b WHERE b.academia_id=m.academia_id AND b.mensalidade_id=m.id AND b.estornado_em IS NULL))
 FROM assinaturas s JOIN academias a ON a.id=s.academia_id
 LEFT JOIN pausas_matricula p ON p.academia_id=s.academia_id AND p.assinatura_id=s.id
 CROSS JOIN LATERAL (SELECT coalesce(max(id),0) ultimo, count(*) FILTER(WHERE acao IN ('trancar','congelar')) pausas
 FROM movimentos_matricula WHERE academia_id=s.academia_id AND assinatura_id=s.id) h
 WHERE s.academia_id=$1 AND s.id=$2`, a, id).Scan(&s.Inicio, &s.Fim, &s.Plano, &s.Nome, &s.Valor, &s.Condicoes, &s.Duracao,
		&s.Hoje, &s.Cancelada, &s.Pausa, &s.TipoPausa, &s.Retorno, &s.DiaPausa, &vencimentos, &s.Ultimo, &s.Pausas, &s.Recorrencia, &emitidas, &s.Atraso)
	if err != nil {
		return s, err
	}
	if err = json.Unmarshal(emitidas, &s.Emitidas); err != nil {
		return s, err
	}
	if len(vencimentos) == 0 {
		s.Vencimentos = calendario(s.Inicio, s.Duracao)
	} else if err = json.Unmarshal(vencimentos, &s.Vencimentos); err != nil {
		return s, err
	}
	return s, nil
}

func movimentar(r *http.Request, db *sql.DB, a, u, id int64, p pedidoMatricula) (any, int, error) {
	ctx := r.Context()
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback()
	papel, err := papelMatricula(ctx, tx, a, u)
	if err != nil {
		return nil, 0, err
	}
	regras, err := regrasDoEspaco(r, tx, a)
	if err != nil {
		return nil, 0, err
	}
	if papel != "admin" && (!regras.Recepcao || p.Unidade != 0) {
		return nil, 0, errProibido
	}
	if p.Unidade != 0 {
		destino, err := papelMatricula(ctx, tx, p.Unidade, u)
		if err != nil {
			return nil, 0, err
		}
		if destino != "admin" {
			return nil, 0, errProibido
		}
		outra, err := regrasDoEspaco(r, tx, p.Unidade)
		if err != nil {
			return nil, 0, err
		}
		if !outra.TransferirUnidade {
			return nil, 0, conflitoMatricula("A unidade de destino não permite transferências.")
		}
	}
	s, err := lerMatricula(ctx, tx, a, id)
	if err != nil {
		return nil, 0, err
	}
	revisao := p.Revisao
	p.Revisao = ""
	pedido, err := json.Marshal(p)
	if err != nil {
		return nil, 0, err
	}
	if revisao != "" {
		var evento int64
		var igual bool
		err = tx.QueryRowContext(ctx, `SELECT id,pedido=$5::jsonb FROM movimentos_matricula
   WHERE academia_id=$1 AND assinatura_id=$2 AND autor_id=$3 AND revisao=$4`, a, id, u, revisao, string(pedido)).Scan(&evento, &igual)
		if err == nil {
			if !igual {
				return nil, 0, errConflito
			}
			return idResposta{evento}, 200, nil
		}
		if !errors.Is(err, sql.ErrNoRows) {
			return nil, 0, err
		}
	}
	if err = s.pode(p, regras); err != nil {
		return nil, 0, err
	}
	var c contratoMatricula
	var detalhe string
	substituir := p.Acao == "transferir" || p.Acao == "trocar"
	if substituir {
		c, detalhe, err = prepararDestino(ctx, tx, s, p, regras)
	} else {
		c, detalhe, err = aplicarPausa(s, p)
	}
	if err != nil {
		return nil, 0, err
	}
	if substituir || c.Fim > s.Fim {
		var colisao bool
		err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM assinaturas WHERE academia_id=$1 AND aluno_id=$2 AND id<>$3
   AND daterange(inicio,coalesce(cancelamento_efetivo,fim+1),'[)') && daterange($4::date,$5::date,'[]'))`,
			c.Academia, c.Aluno, id, c.Inicio, c.Fim).Scan(&colisao)
		if err != nil {
			return nil, 0, err
		}
		if colisao {
			return nil, 0, conflitoMatricula("Já existe outra matrícula nesse período. Confira as datas do aluno.")
		}
	}
	resumo := previsaoMatricula{Dia: s.Hoje, Fim: c.Fim, Valor: c.Valor, Detalhe: detalhe, Emitidas: len(s.Emitidas)}
	if p.Acao != "trancar" {
		for _, v := range c.Vencimentos {
			if v >= c.Inicio && v >= s.Hoje {
				resumo.Proxima = v
				break
			}
		}
	}
	// A revisão identifica o estado exibido, inclusive preço, parcelas e contrato de destino.
	dados, err := json.Marshal([]any{a, u, id, p, regras, s.Ultimo, s.Emitidas, c, resumo})
	if err != nil {
		return nil, 0, err
	}
	hash := sha256.Sum256(dados)
	resumo.Revisao = hex.EncodeToString(hash[:])
	if revisao == "" {
		return resumo, 200, nil
	}
	if revisao != resumo.Revisao {
		return nil, 0, conflitoMatricula("Os dados mudaram. Revise a alteração novamente.")
	}
	evento, err := aplicarMovimento(ctx, tx, s, c, p, u, resumo, string(pedido))
	if err != nil {
		return nil, 0, err
	}
	return idResposta{evento}, 200, tx.Commit()
}

func aplicarMovimento(ctx context.Context, tx *sql.Tx, s situacaoMatricula, c contratoMatricula, p pedidoMatricula, u int64, prev previsaoMatricula, pedido string) (int64, error) {
	var err error
	var antes any
	if p.Acao == "transferir" || p.Acao == "trocar" {
		err = substituirContrato(ctx, tx, s, c, p, u, prev.Revisao)
		if p.Unidade != 0 {
			prev.Detalhe = "Transferência para a unidade #" + strconv.FormatInt(p.Unidade, 10)
		}
	} else {
		if p.Acao == "reativar" {
			_, err = tx.ExecContext(ctx, `UPDATE movimentos_matricula SET retomada=$3::date WHERE academia_id=$1 AND id=$2`, s.Academia, s.Pausa, s.Hoje)
		}
		if err != nil {
			return 0, err
		}
		if p.Acao == "congelar" || p.Acao == "trancar" {
			antes = arrayDatas(s.Vencimentos)
		}
		_, err = tx.ExecContext(ctx, `UPDATE assinaturas SET fim=$3::date,vencimentos_ajustados=$4::date[] WHERE academia_id=$1 AND id=$2`,
			s.Academia, s.ID, c.Fim, arrayDatas(c.Vencimentos))
	}
	if err != nil {
		return 0, err
	}
	var evento int64
	err = tx.QueryRowContext(ctx, `INSERT INTO movimentos_matricula
 (academia_id,assinatura_id,autor_id,acao,dia,retorno,fim_anterior,fim,vencimentos_antes,detalhe,motivo,revisao,pedido)
 VALUES ($1,$2,$3,$4,$5::date,nullif($6,'')::date,$7::date,$8::date,$9::date[],$10,$11,$12,$13::jsonb) RETURNING id`,
		s.Academia, s.ID, u, p.Acao, s.Hoje, p.Retorno, s.Fim, c.Fim, antes, prev.Detalhe, p.Motivo, prev.Revisao, pedido).Scan(&evento)
	return evento, err
}
