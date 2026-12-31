package financeiro

import (
	"context"
	"database/sql"
	"fmt"
)

func prepararDestino(ctx context.Context, tx *sql.Tx, s situacaoMatricula, p pedidoMatricula, regras regrasMatricula) (contratoMatricula, string, error) {
	c := s.contratoMatricula
	c.ID = 0
	c.Inicio = s.Hoje
	var detalhe string
	var err error
	switch {
	case p.Acao == "trocar":
		var fim string
		c.Plano = p.Plano
		err = tx.QueryRowContext(ctx, `SELECT nome,valor_centavos,duracao_meses,condicoes,
   (($3::date+make_interval(months=>duracao_meses))::date-1)::text FROM planos
   WHERE academia_id=$1 AND id=$2 AND ativo FOR SHARE`, s.Academia, p.Plano, s.Hoje).Scan(&c.Nome, &c.Valor, &c.Duracao, &c.Condicoes, &fim)
		if err == nil && !regras.ManterFim {
			c.Fim = fim
			if len(fim) != 10 {
				return c, "", errInvalido
			}
			c.Vencimentos = calendario(s.Hoje, c.Duracao)
		}
		detalhe = "Novo plano · " + c.Nome
	case p.Unidade != 0:
		c.Academia = p.Unidade
		c.Plano = p.Plano
		detalhe, err = localizarUnidade(ctx, tx, s, &c)
	default:
		c.Aluno = p.Aluno
		var nome string
		err = tx.QueryRowContext(ctx, `SELECT nome FROM alunos WHERE academia_id=$1 AND id=$2 AND status='ativo' FOR NO KEY UPDATE`, c.Academia, c.Aluno).Scan(&nome)
		detalhe = fmt.Sprintf("Para %s · #%d", nome, c.Aluno)
	}
	if err != nil {
		return c, "", err
	}
	ocupadas := mesesOcupados(s.Emitidas)
	restantes := []string{}
	for _, dia := range c.Vencimentos {
		if p.Acao == "trocar" && dia < c.Inicio && dia[:7] == c.Inicio[:7] {
			dia = c.Inicio
		}
		if dia >= c.Inicio && !ocupadas[dia[:7]] {
			restantes = append(restantes, dia)
		}
	}
	c.Vencimentos = restantes
	if p.Acao == "transferir" {
		var conflito bool
		err = tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM mensalidades m
   JOIN unnest($3::date[]) dia ON m.competencia=date_trunc('month',dia)::date
   WHERE m.academia_id=$1 AND m.aluno_id=$2)`, c.Academia, c.Aluno, arrayDatas(c.Vencimentos)).Scan(&conflito)
		if err != nil {
			return c, "", err
		}
		if conflito {
			return c, "", conflitoMatricula("O destino já tem uma mensalidade em uma das competências a transferir.")
		}
	}
	return c, detalhe, nil
}

// Não cria cadastros nem copia a ficha entre espaços. Se há dois identificadores, ambos precisam concordar.
func localizarUnidade(ctx context.Context, tx *sql.Tx, s situacaoMatricula, c *contratoMatricula) (string, error) {
	var unidade, hoje string
	err := tx.QueryRowContext(ctx, `SELECT a.nome,(now() AT TIME ZONE a.fuso)::date::text,p.nome
 FROM academias a JOIN planos p ON p.academia_id=a.id AND p.ativo AND p.id=$3
 WHERE a.id=$2 AND a.tipo='academia' AND EXISTS(SELECT 1 FROM academias WHERE id=$1 AND tipo='academia')
 FOR SHARE OF a,p`, s.Academia, c.Academia, c.Plano).Scan(&unidade, &hoje, &c.Nome)
	if err != nil {
		return "", err
	}
	if hoje != s.Hoje {
		return "", conflitoMatricula("As unidades estão em dias diferentes. Tente após a virada do dia nas duas.")
	}
	var nome string
	rows, err := tx.QueryContext(ctx, `SELECT d.id,d.nome FROM alunos a JOIN alunos d ON d.academia_id=$3
 WHERE a.academia_id=$1 AND a.id=$2 AND d.status='ativo'
 AND (a.usuario_id IS NULL OR d.usuario_id IS NULL OR a.usuario_id=d.usuario_id)
 AND (a.cpf IS NULL OR d.cpf IS NULL OR a.cpf=d.cpf)
 AND (a.usuario_id=d.usuario_id OR a.cpf=d.cpf OR (lower(a.email)=lower(d.email) AND a.data_nascimento=d.data_nascimento))
 ORDER BY d.id LIMIT 2 FOR NO KEY UPDATE OF a,d`, s.Academia, s.Aluno, c.Academia)
	if err != nil {
		return "", err
	}
	defer rows.Close()
	n := 0
	for rows.Next() {
		if err = rows.Scan(&c.Aluno, &nome); err != nil {
			return "", err
		}
		n++
	}
	if err = rows.Err(); err != nil {
		return "", err
	}
	if n == 0 {
		return "", conflitoMatricula("Cadastre e ative o mesmo aluno no destino. Confira a conta, o CPF ou o e-mail e nascimento.")
	}
	if n > 1 {
		return "", conflitoMatricula("Há mais de um cadastro compatível na unidade. Confira os dados do aluno.")
	}
	return fmt.Sprintf("%s · %s (#%d) · %s", unidade, nome, c.Aluno, c.Nome), nil
}

func substituirContrato(ctx context.Context, tx *sql.Tx, s situacaoMatricula, c contratoMatricula, p pedidoMatricula, u int64, revisao string) error {
	// Na troca, a competência corrente ainda não emitida é sempre do novo plano.
	// Em transferências, vencimentos anteriores à transferência ficam com o titular original.
	limite := s.Hoje
	if p.Acao == "trocar" {
		limite = s.Hoje[:7] + "-01"
	}
	passados := []string{}
	for _, v := range s.Vencimentos {
		if v < limite {
			passados = append(passados, v)
		}
	}
	_, err := tx.ExecContext(ctx, `UPDATE assinaturas SET cancelada_em=clock_timestamp(),cancelamento_efetivo=$3::date,
 vencimentos_ajustados=$4::date[] WHERE academia_id=$1 AND id=$2`, s.Academia, s.ID, s.Hoje, arrayDatas(passados))
	if err != nil {
		return err
	}
	var id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO assinaturas
 (academia_id,aluno_id,plano_id,inicio,fim,nome_plano,condicoes,valor_centavos,duracao_meses,vencimentos_ajustados)
 VALUES($1,$2,$3,$4::date,$5::date,$6,$7,$8,$9,$10::date[]) RETURNING id`,
		c.Academia, c.Aluno, c.Plano, c.Inicio, c.Fim, c.Nome, c.Condicoes, c.Valor, c.Duracao, arrayDatas(c.Vencimentos)).Scan(&id)
	if err != nil {
		return err
	}
	acao, detalhe := "receber", "Matrícula recebida por transferência"
	if p.Acao == "trocar" {
		acao, detalhe = "iniciar", "Plano anterior · "+s.Nome
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO movimentos_matricula
 (academia_id,assinatura_id,autor_id,acao,dia,fim_anterior,fim,detalhe,motivo,revisao,pedido)
 VALUES ($1,$2,$3,$4,$5::date,$6::date,$7::date,$8,'',$9,'{}')`, c.Academia, id, u, acao, s.Hoje, s.Fim, c.Fim, detalhe, revisao)
	return err
}
