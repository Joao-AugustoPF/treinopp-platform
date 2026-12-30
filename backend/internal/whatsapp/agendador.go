package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

func agoraAutomacao() time.Time { return time.Now().UTC() }

// O mesmo conjunto de regras seleciona candidatos e revalida a reserva.
// O instante é fornecido pelo chamador para tornar o calendário verificável.
const candidatosAutomacao = `WITH base AS (
    SELECT a.academia_id,a.id AS aluno_id,a.nome,t.telefone,c.id AS canal_id,c.provedor,
        c.automacao_geracao AS canal_geracao,aut.versao,aut.configuracao,g.fuso,($1::timestamptz AT TIME ZONE g.fuso) AS local,
        coalesce(ativ.ultima_atividade,a.criado_em) AS atividade
    FROM alunos a JOIN academias g ON g.id=a.academia_id
    JOIN atividade_alunos ativ ON (ativ.academia_id,ativ.aluno_id)=(a.academia_id,a.id)
    JOIN wa_contatos t ON (t.academia_id,t.aluno_id)=(a.academia_id,a.id)
    JOIN wa_automacoes aut ON aut.academia_id=a.academia_id
    JOIN wa_canais c ON c.academia_id=a.academia_id AND c.ativo
        AND (c.provedor='oficial' OR c.evolution_estado='conectado')
    JOIN LATERAL (SELECT autorizado,telefone FROM wa_consentimentos
        WHERE academia_id=a.academia_id AND aluno_id=a.id ORDER BY id DESC LIMIT 1) consent ON true
    WHERE ($2::bigint=0 OR a.academia_id=$2) AND ($3::bigint=0 OR a.id=$3) AND a.status='ativo'
        AND consent.autorizado AND consent.telefone=t.telefone
        AND NOT EXISTS (SELECT 1 FROM wa_opt_out o WHERE o.academia_id=a.academia_id AND o.telefone=t.telefone)
), candidatos AS (
    SELECT DISTINCT ON (b.academia_id,b.telefone,r.motivo,r.fato)
        b.academia_id,b.aluno_id,b.nome,b.telefone,b.canal_id,b.canal_geracao,b.provedor,b.versao,
        r.motivo,r.fato,r.mensalidade_id,r.vencimento,r.regra
    FROM base b CROSS JOIN LATERAL (
        SELECT 'inatividade'::text AS motivo,
            to_char(b.atividade AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US') AS fato,
            NULL::bigint AS mensalidade_id,''::text AS vencimento,b.configuracao->'inatividade' AS regra
        WHERE b.local::date - (b.atividade AT TIME ZONE b.fuso)::date >= (b.configuracao->'inatividade'->>'dias')::int
        UNION ALL
        SELECT regra_tipo.motivo,to_char(m.competencia,'YYYY-MM-DD'),m.id,
            to_char(m.vencimento,'YYYY-MM-DD'),b.configuracao->regra_tipo.motivo
        FROM assinaturas s JOIN mensalidades m ON (m.academia_id,m.assinatura_id)=(s.academia_id,s.id)
        CROSS JOIN (VALUES ('vencimento'),('atraso')) regra_tipo(motivo)
        WHERE (s.academia_id,s.aluno_id)=(b.academia_id,b.aluno_id)
            AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE p.academia_id=m.academia_id
                AND p.mensalidade_id=m.id AND p.estornado_em IS NULL)
            AND ((regra_tipo.motivo='vencimento' AND b.local::date BETWEEN
                    m.vencimento - (b.configuracao->'vencimento'->>'dias')::int AND m.vencimento)
                OR (regra_tipo.motivo='atraso' AND b.local::date >=
                    m.vencimento + (b.configuracao->'atraso'->>'dias')::int))
    ) r
    WHERE (r.regra->>'ativa')::boolean AND b.local::time >= (r.regra->>'horario')::time
        AND (b.provedor='evolution' OR coalesce(r.regra->>'templateNome','') <> '')
    ORDER BY b.academia_id,b.telefone,r.motivo,r.fato,r.mensalidade_id NULLS FIRST
) `

func enfileirarAutomacao(ctx context.Context, db *sql.DB, agora time.Time, academia int64, limite int) error {
	_, err := db.ExecContext(ctx, candidatosAutomacao+`
        INSERT INTO wa_automacao_envios(academia_id,aluno_id,telefone,canal_id,canal_geracao,motivo,fato,mensalidade_id,versao)
        SELECT c.academia_id,c.aluno_id,c.telefone,c.canal_id,c.canal_geracao,c.motivo,c.fato,c.mensalidade_id,c.versao
        FROM candidatos c WHERE NOT EXISTS (SELECT 1 FROM wa_automacao_envios e
            WHERE (e.academia_id,e.telefone,e.motivo,e.fato)=(c.academia_id,c.telefone,c.motivo,c.fato))
        ORDER BY c.academia_id,c.aluno_id,c.motivo,c.fato LIMIT $4
        ON CONFLICT (academia_id,telefone,motivo,fato) DO NOTHING`, agora, academia, int64(0), limite)
	return err
}

type reservaAutomacao struct {
	id, academia, aluno, canal, geracao, versao, mensagem int64
	telefone, motivo, fato, conteudo                      string
	mensalidade                                           sql.NullInt64
}

type candidatoAutomacao struct {
	nome, provedor, vencimento string
	regra                      regraAutomacao
}

func lerCandidatoAutomacao(ctx context.Context, db consultaConsentimentoAutomacao, agora time.Time, r reservaAutomacao) (c candidatoAutomacao, err error) {
	var regra []byte
	var mensalidade any
	if r.mensalidade.Valid {
		mensalidade = r.mensalidade.Int64
	}
	err = db.QueryRowContext(ctx, candidatosAutomacao+`
        SELECT nome,provedor,vencimento,regra FROM candidatos
        WHERE academia_id=$2 AND aluno_id=$3 AND telefone=$4 AND motivo=$5 AND fato=$6
            AND canal_id=$7 AND versao=$8 AND mensalidade_id IS NOT DISTINCT FROM $9::bigint AND canal_geracao=$10`,
		agora, r.academia, r.aluno, r.telefone, r.motivo, r.fato, r.canal, r.versao, mensalidade, r.geracao).
		Scan(&c.nome, &c.provedor, &c.vencimento, &regra)
	if err == nil {
		err = json.Unmarshal(regra, &c.regra)
	}
	return c, err
}

// Uma reserva incerta é durável antes de qualquer efeito externo. Se o processo
// cair, outra execução não volta a enviar a mesma mensagem.
func reservarAutomacao(ctx context.Context, db *sql.DB, agora time.Time, academia int64) (r reservaAutomacao, reservado bool, err error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return r, false, err
	}
	defer tx.Rollback()
	err = tx.QueryRowContext(ctx, `SELECT id,academia_id,aluno_id,telefone,canal_id,canal_geracao,motivo,fato,mensalidade_id,versao
        FROM wa_automacao_envios WHERE situacao='pendente' AND ($1::bigint=0 OR academia_id=$1)
        ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`, academia).
		Scan(&r.id, &r.academia, &r.aluno, &r.telefone, &r.canal, &r.geracao, &r.motivo, &r.fato, &r.mensalidade, &r.versao)
	if errors.Is(err, sql.ErrNoRows) {
		return r, false, nil
	}
	if err != nil {
		return r, false, err
	}
	c, err := lerCandidatoAutomacao(ctx, tx, agora, r)
	if errors.Is(err, sql.ErrNoRows) {
		_, err = tx.ExecContext(ctx, `UPDATE wa_automacao_envios SET situacao='cancelada',atualizado_em=clock_timestamp() WHERE id=$1`, r.id)
		if err != nil {
			return r, false, err
		}
		return r, true, tx.Commit()
	}
	if err != nil {
		return r, false, err
	}
	r.conteudo = c.registro(r.motivo)
	tipo := "texto"
	if c.provedor == "oficial" {
		tipo = "template"
	}
	if !textoValido(r.conteudo) {
		_, err = tx.ExecContext(ctx, `UPDATE wa_automacao_envios SET situacao='cancelada',atualizado_em=clock_timestamp() WHERE id=$1`, r.id)
		if err != nil {
			return r, false, err
		}
		return r, true, tx.Commit()
	}
	if err = travarDistribuicaoWhatsApp(ctx, tx, r.academia); err != nil {
		return r, false, err
	}
	conversa, err := conversaDoContato(ctx, tx, r.academia, r.canal, r.telefone, sql.NullInt64{Int64: r.aluno, Valid: true})
	if errors.Is(err, sql.ErrNoRows) {
		_, err = tx.ExecContext(ctx, `UPDATE wa_automacao_envios SET situacao='cancelada',atualizado_em=clock_timestamp() WHERE id=$1`, r.id)
		if err != nil {
			return r, false, err
		}
		return r, true, tx.Commit()
	}
	if err != nil {
		return r, false, err
	}
	err = tx.QueryRowContext(ctx, `INSERT INTO wa_mensagens(academia_id,conversa_id,canal_id,direcao,tipo,conteudo,estado,ocorrida_em)
        VALUES ($1,$2,$3,'saida',$4,$5,'incerta',clock_timestamp()) RETURNING id`,
		r.academia, conversa, r.canal, tipo, r.conteudo).Scan(&r.mensagem)
	if err != nil {
		return r, false, err
	}
	_, err = tx.ExecContext(ctx, `UPDATE wa_automacao_envios SET situacao='incerta',mensagem_id=$2,atualizado_em=clock_timestamp() WHERE id=$1`, r.id, r.mensagem)
	if err != nil {
		return r, false, err
	}
	return r, true, tx.Commit()
}

func finalizarAutomacao(ctx context.Context, db *sql.DB, r reservaAutomacao, situacao, mensagemEstado, provedorID string) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var id any
	if provedorID != "" {
		id = provedorID
		if err = travarStatus(ctx, tx, r.academia, r.canal, provedorID); err != nil {
			return err
		}
	}
	_, err = tx.ExecContext(ctx, `UPDATE wa_mensagens SET estado=$3,provedor_id=$4,atualizada_em=clock_timestamp()
        WHERE academia_id=$1 AND id=$2`, r.academia, r.mensagem, mensagemEstado, id)
	if err != nil {
		return err
	}
	if err = aplicarStatusPendente(ctx, tx, r.academia, r.canal, provedorID); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `UPDATE wa_automacao_envios SET situacao=$3,atualizado_em=clock_timestamp()
        WHERE academia_id=$1 AND id=$2`, r.academia, r.id, situacao)
	if err != nil {
		return err
	}
	return tx.Commit()
}

func (c candidatoAutomacao) registro(motivo string) string {
	texto, parametros := c.regra.mensagem(motivo, c.nome, c.vencimento)
	if c.provedor == "oficial" {
		return c.regra.TemplateNome + " (" + c.regra.TemplateIdioma + "): " + strings.Join(parametros, ", ")
	}
	return texto
}

// O canal e a autorização permanecem estáveis entre a última leitura e o envio.
func (s *Servico) enviarPorCanal(ctx context.Context, db *sql.DB, r reservaAutomacao, relogio func() time.Time) (string, error) {
	academia, canalID, telefone := r.academia, r.canal, r.telefone
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	c, err := canalAtivo(ctx, tx, academia)
	if err != nil {
		return "", err
	}
	if c.id != canalID {
		return "", errConflito
	}
	if err = travarContatoAutomacao(ctx, tx, academia, telefone); err != nil {
		return "", err
	}
	atual, err := lerCandidatoAutomacao(ctx, tx, relogio(), r)
	if errors.Is(err, sql.ErrNoRows) {
		return "", errConflito
	}
	if err != nil {
		return "", err
	}
	texto, parametros := atual.regra.mensagem(r.motivo, atual.nome, atual.vencimento)
	if atual.registro(r.motivo) != r.conteudo {
		return "", errConflito
	}
	var conteudo map[string]any
	if c.provedor == "evolution" {
		if !textoValido(texto) {
			return "", errDados
		}
		conteudo = map[string]any{"type": "text", "text": map[string]string{"body": texto}}
	} else {
		conteudo, err = montarTemplate(atual.regra.TemplateNome, atual.regra.TemplateIdioma, parametros)
		if err != nil {
			return "", err
		}
	}
	// O bloqueio compartilhado impede desconexão ou troca durante o envio.
	id, err := s.enviar(ctx, c, academia, telefone, conteudo)
	if err != nil {
		return "", err
	}
	if err = tx.Commit(); err != nil {
		return "", errors.Join(ErrEnvioIncerto, err)
	}
	return id, nil
}

func (s *Servico) enviarAutomacao(ctx context.Context, db *sql.DB, relogio func() time.Time, r reservaAutomacao) error {
	if r.mensagem == 0 {
		return nil
	}
	provedorID, err := s.enviarPorCanal(ctx, db, r, relogio)
	situacao, estado := "falha", "falha"
	var erroInterno error
	switch {
	case err == nil:
		situacao, estado = "enviada", "enviada"
	case errors.Is(err, errConflito):
		situacao = "cancelada"
	case errors.Is(err, ErrEnvioIncerto):
		situacao, estado = "incerta", "incerta"
	case !errors.Is(err, ErrEnvioRecusado):
		erroInterno = err
	}
	persistir, cancelar := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancelar()
	return errors.Join(erroInterno, finalizarAutomacao(persistir, db, r, situacao, estado, provedorID))
}

// ProcessarAutomacao executa uma rodada limitada para todas as academias.
func (s *Servico) ProcessarAutomacao(ctx context.Context, db *sql.DB, limite int) (int, error) {
	return s.processarAutomacaoEm(ctx, db, limite, 0, agoraAutomacao)
}

func (s *Servico) processarAutomacaoEm(ctx context.Context, db *sql.DB, limite int, academia int64, relogio func() time.Time) (int, error) {
	if limite < 1 || limite > 100 {
		return 0, errDados
	}
	if err := enfileirarAutomacao(ctx, db, relogio(), academia, limite); err != nil {
		return 0, err
	}
	for n := 0; n < limite; n++ {
		r, ok, err := reservarAutomacao(ctx, db, relogio(), academia)
		if err != nil || !ok {
			return n, err
		}
		if err = s.enviarAutomacao(ctx, db, relogio, r); err != nil {
			return n, err
		}
	}
	return limite, nil
}

type envioAutomacao struct {
	ID           int64     `json:"id"`
	AlunoID      int64     `json:"alunoId"`
	CanalID      int64     `json:"canalId"`
	Motivo       string    `json:"motivo"`
	Fato         string    `json:"fato"`
	Situacao     string    `json:"situacao"`
	MensagemID   *int64    `json:"mensagemId"`
	CriadoEm     time.Time `json:"criadoEm"`
	AtualizadoEm time.Time `json:"atualizadoEm"`
}

type paginaEnviosAutomacao struct {
	Items []envioAutomacao `json:"items"`
	Total int64            `json:"total"`
}

func listarEnviosAutomacao(ctx context.Context, db *sql.DB, academia int64, pagina, tamanho int) (paginaEnviosAutomacao, error) {
	p := paginaEnviosAutomacao{Items: []envioAutomacao{}}
	if err := db.QueryRowContext(ctx, `SELECT count(*) FROM wa_automacao_envios WHERE academia_id=$1`, academia).Scan(&p.Total); err != nil {
		return p, err
	}
	rows, err := db.QueryContext(ctx, `SELECT id,aluno_id,canal_id,motivo,fato,situacao,mensagem_id,criado_em,atualizado_em
        FROM wa_automacao_envios WHERE academia_id=$1 ORDER BY id DESC LIMIT $2 OFFSET $3`, academia, tamanho, pagina*tamanho)
	if err != nil {
		return p, err
	}
	defer rows.Close()
	for rows.Next() {
		var e envioAutomacao
		if err := rows.Scan(&e.ID, &e.AlunoID, &e.CanalID, &e.Motivo, &e.Fato, &e.Situacao, &e.MensagemID, &e.CriadoEm, &e.AtualizadoEm); err != nil {
			return p, err
		}
		p.Items = append(p.Items, e)
	}
	return p, rows.Err()
}
