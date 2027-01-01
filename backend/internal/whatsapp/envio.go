package whatsapp

import (
	"context"
	"database/sql"
	"errors"
	"regexp"
	"strings"
	"time"
	"treinopp/backend/internal/triagem"
	"unicode"
	"unicode/utf8"
)

var (
	// ErrEnvioRecusado indica rejeição definitiva pelo provedor.
	ErrEnvioRecusado = errors.New("mensagem recusada")
	// ErrEnvioIncerto indica que o provedor pode ter recebido o envio.
	ErrEnvioIncerto = errors.New("resultado do envio incerto")
	errRecusado     = ErrEnvioRecusado
	templateNome    = regexp.MustCompile(`^[a-z0-9_]{1,512}$`)
	templateIdioma  = regexp.MustCompile(`^[a-z]{2,3}(_[A-Z]{2})?$`)
)

func idMensagem(s string) bool {
	return len(s) > 0 && len(s) <= 512 && !strings.ContainsFunc(s, func(r rune) bool { return unicode.IsSpace(r) || unicode.IsControl(r) })
}

func textoValido(s string) bool {
	return strings.TrimSpace(s) != "" && utf8.RuneCountInString(s) <= 4096 && !strings.ContainsRune(s, 0)
}

func (s *Servico) enviar(ctx context.Context, c canal, academia int64, telefone string, conteudo map[string]any) (string, error) {
	if c.provedor == "evolution" {
		texto, ok := conteudo["text"].(map[string]string)
		if !ok || conteudo["type"] != "text" || !nomeInstancia.MatchString(c.instancia) {
			return "", errDados
		}
		// Uma alteração remota de número não pode redirecionar mensagens antigas.
		instancia, err := s.buscarInstancia(ctx, c.instancia)
		if err != nil || instancia == nil || c.telefone == "" || telefoneEvolution(instancia.OwnerJid) != c.telefone {
			return "", ErrEnvioRecusado
		}
		estado, err := s.estadoRemotoEvolution(ctx, c.instancia)
		if err != nil || estado != "open" {
			return "", ErrEnvioRecusado
		}
		var resposta struct {
			Key struct {
				ID string `json:"id"`
			} `json:"key"`
		}
		err = s.chamarEvolution(ctx, "POST", "/message/sendText/"+c.instancia,
			map[string]any{"number": strings.TrimPrefix(telefone, "+"), "text": texto["body"], "linkPreview": false}, &resposta)
		if err != nil {
			return "", erroEnvio(err)
		}
		if !idMensagem(resposta.Key.ID) {
			return "", ErrEnvioIncerto
		}
		return resposta.Key.ID, nil
	}
	token, err := s.decifrar(academia, c.numero, c.token)
	if err != nil {
		return "", err
	}
	payload := map[string]any{"messaging_product": "whatsapp", "recipient_type": "individual",
		"to": strings.TrimPrefix(telefone, "+")}
	for k, v := range conteudo {
		payload[k] = v
	}
	var resposta struct {
		Messages []struct {
			ID string `json:"id"`
		} `json:"messages"`
	}
	if err = s.chamar(ctx, "POST", c.numero+"/messages", token, payload, &resposta); err != nil {
		return "", erroEnvio(err)
	}
	if len(resposta.Messages) != 1 || !idMensagem(resposta.Messages[0].ID) {
		return "", ErrEnvioIncerto
	}
	return resposta.Messages[0].ID, nil
}

func erroEnvio(err error) error {
	if errors.Is(err, ErrEnvioRecusado) {
		return ErrEnvioRecusado
	}
	return errors.Join(ErrEnvioIncerto, err)
}

func montarTemplate(nome, idioma string, parametros []string) (map[string]any, error) {
	if !templateNome.MatchString(nome) || !templateIdioma.MatchString(idioma) || len(parametros) > 100 {
		return nil, errDados
	}
	parametrosMeta := make([]map[string]string, 0, len(parametros))
	for _, p := range parametros {
		if !textoValido(p) {
			return nil, errDados
		}
		parametrosMeta = append(parametrosMeta, map[string]string{"type": "text", "text": p})
	}
	modelo := map[string]any{"name": nome, "language": map[string]string{"code": idioma}}
	if len(parametrosMeta) > 0 {
		modelo["components"] = []any{map[string]any{"type": "body", "parameters": parametrosMeta}}
	}
	return map[string]any{"type": "template", "template": modelo}, nil
}

// EnviarTemplate transmite um modelo já aprovado. O chamador é responsável pelo
// registro e pela idempotência da operação de negócio que solicita o envio.
func (s *Servico) EnviarTemplate(ctx context.Context, db *sql.DB, academia int64, telefone, nome, idioma string, parametros []string) (string, error) {
	if !s.disponivel() {
		return "", errIndisponivel
	}
	telefone = normalizarTelefone(telefone)
	if telefone == "" || !templateNome.MatchString(nome) || !templateIdioma.MatchString(idioma) || len(parametros) > 100 {
		return "", errDados
	}
	conteudo, err := montarTemplate(nome, idioma, parametros)
	if err != nil {
		return "", err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	c, err := canalAtivo(ctx, tx, academia)
	if err != nil {
		return "", err
	}
	if c.provedor != "oficial" {
		return "", errConflito
	}
	if err = verificarOptOut(ctx, tx, academia, telefone); err != nil {
		return "", err
	}
	id, err := s.enviar(ctx, c, academia, telefone, conteudo)
	if err != nil {
		return "", err
	}
	if err = tx.Commit(); err != nil {
		return "", err
	}
	return id, nil
}

func verificarOptOut(ctx context.Context, tx *sql.Tx, academia int64, telefone string) error {
	var bloqueado bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_opt_out WHERE academia_id=$1 AND telefone=$2)`, academia, telefone).Scan(&bloqueado)
	if err != nil {
		return err
	}
	if bloqueado {
		return errConflito
	}
	return nil
}

type mensagemSaida struct {
	ID       int64     `json:"id"`
	Conversa int64     `json:"conversaId"`
	Estado   string    `json:"estado"`
	Provedor *string   `json:"provedorId"`
	Ocorrida time.Time `json:"ocorridaEm"`
}

func lerSaida(row *sql.Row) (mensagemSaida, error) {
	var m mensagemSaida
	err := row.Scan(&m.ID, &m.Conversa, &m.Estado, &m.Provedor, &m.Ocorrida)
	return m, err
}

func (s *Servico) enviarTexto(ctx context.Context, db *sql.DB, academia, conversa, usuario int64, chave, conteudo string) (mensagemSaida, error) {
	if strings.HasPrefix(chave, "triagem:") || strings.HasPrefix(chave, "agente:") {
		return mensagemSaida{}, errDados
	}
	return s.enviarTextoReservado(ctx, db, academia, conversa, usuario, chave, conteudo, nil)
}

func (s *Servico) enviarTextoReservado(ctx context.Context, db *sql.DB, academia, conversa, usuario int64, chave, conteudo string, ficha *triagem.Ficha) (mensagemSaida, error) {
	registro := conteudo
	ehAgente := strings.HasPrefix(chave, "agente:")
	if ehAgente {
		registro, _, _ = strings.Cut(conteudo, separadorVideo)
	}
	if ficha != nil {
		registro = "Triagem de treino · mensagem privada"
	}
	if !textoValido(conteudo) || !chaveValida(chave) {
		return mensagemSaida{}, errDados
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return mensagemSaida{}, err
	}
	defer tx.Rollback()
	var equipe, treinador bool
	err = tx.QueryRowContext(ctx, `SELECT gestao,treinador_id IS NOT NULL FROM wa_equipe WHERE academia_id=$1 AND usuario_id=$2`, academia, usuario).Scan(&equipe, &treinador)
	if errors.Is(err, sql.ErrNoRows) {
		return mensagemSaida{}, errAcesso
	}
	if err != nil {
		return mensagemSaida{}, err
	}
	if !equipe && !treinador {
		return mensagemSaida{}, errAcesso
	}

	// Serializa a chave inclusive quando duas requisições usam conversas diferentes.
	if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('wa-chave:'||$1::bigint::text||':'||$2::text,0))`, academia, chave); err != nil {
		return mensagemSaida{}, err
	}
	var anteriorTexto string
	var anteriorAutor, anteriorConversa int64
	var anterior mensagemSaida
	err = tx.QueryRowContext(ctx, `SELECT id,conversa_id,estado,provedor_id,ocorrida_em,conteudo,autor_id,conversa_id
        FROM wa_mensagens WHERE academia_id=$1 AND chave=$2`, academia, chave).
		Scan(&anterior.ID, &anterior.Conversa, &anterior.Estado, &anterior.Provedor, &anterior.Ocorrida, &anteriorTexto, &anteriorAutor, &anteriorConversa)
	if err == nil {
		if anteriorAutor != usuario || anteriorConversa != conversa || anteriorTexto != registro {
			return mensagemSaida{}, errConflito
		}
		var responsavel sql.NullInt64
		if err = tx.QueryRowContext(ctx, `SELECT responsavel_id FROM wa_conversas WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, conversa).Scan(&responsavel); err != nil {
			return mensagemSaida{}, err
		}
		if (responsavel.Valid && responsavel.Int64 != usuario) || (!equipe && !responsavel.Valid) {
			return mensagemSaida{}, errAcesso
		}
		return anterior, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return mensagemSaida{}, err
	}
	if !s.disponivel() && !s.disponivelEvolution() {
		return mensagemSaida{}, errIndisponivel
	}

	// Canal, distribuição e conversa na mesma ordem do webhook.
	c, errCanal := canalAtivo(ctx, tx, academia)
	if err = travarDistribuicaoWhatsApp(ctx, tx, academia); err != nil {
		return mensagemSaida{}, err
	}
	var canalID int64
	var telefone, estado string
	var responsavel sql.NullInt64
	var permitida bool
	err = tx.QueryRowContext(ctx, `SELECT c.canal_id,c.telefone,c.estado,c.responsavel_id,s.bloqueio IS NULL
        FROM wa_conversas c JOIN wa_situacao_conversas s ON s.academia_id=c.academia_id AND s.conversa_id=c.id
        WHERE c.academia_id=$1 AND c.id=$2 FOR UPDATE OF c`, academia, conversa).
		Scan(&canalID, &telefone, &estado, &responsavel, &permitida)
	if err != nil {
		return mensagemSaida{}, err
	}
	if (!equipe && (!treinador || !responsavel.Valid || responsavel.Int64 != usuario)) ||
		(responsavel.Valid && responsavel.Int64 != usuario) {
		return mensagemSaida{}, errAcesso
	}
	if estado != "aberta" {
		return mensagemSaida{}, errConflito
	}
	if errCanal != nil {
		return mensagemSaida{}, errCanal
	}
	if c.id != canalID {
		return mensagemSaida{}, errConflito
	}
	if !permitida {
		return mensagemSaida{}, errConflito
	}
	if err = verificarOptOut(ctx, tx, academia, telefone); err != nil {
		return mensagemSaida{}, err
	}
	if ehAgente {
		if err = validarEnvioAssistente(ctx, tx, academia, usuario, conversa, chave, telefone); err != nil {
			return mensagemSaida{}, err
		}
	}
	if ficha != nil {
		if err = validarEnvioTriagem(ctx, tx, ficha); err != nil {
			return mensagemSaida{}, err
		}
	}
	if !responsavel.Valid {
		disponivel, err := travarAtendenteWhatsApp(ctx, tx, academia, nil, usuario)
		if err != nil {
			return mensagemSaida{}, err
		}
		if !disponivel {
			return mensagemSaida{}, errConflito
		}
		if err = registrarAtribuicao(ctx, tx, academia, usuario); err != nil {
			return mensagemSaida{}, err
		}
		if _, err = tx.ExecContext(ctx, `UPDATE wa_conversas SET responsavel_id=$3 WHERE academia_id=$1 AND id=$2`, academia, conversa, usuario); err != nil {
			return mensagemSaida{}, err
		}
	}
	m, err := lerSaida(tx.QueryRowContext(ctx, `INSERT INTO wa_mensagens(academia_id,conversa_id,canal_id,direcao,tipo,conteudo,autor_id,chave,estado,ocorrida_em)
        VALUES ($1,$2,$3,'saida','texto',$4,$5,$6,'reservada',clock_timestamp())
        RETURNING id,conversa_id,estado,provedor_id,ocorrida_em`, academia, conversa, c.id, registro, usuario, chave))
	if err != nil {
		return mensagemSaida{}, erroBanco(err)
	}
	if err = tx.Commit(); err != nil {
		return mensagemSaida{}, err
	}

	// A reserva fica durável antes do efeito externo. Uma queda deixa a reserva
	// sem reenvio automático, inclusive quando a resposta do provedor é incerta.
	persistir, cancelar := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancelar()
	envio, err := db.BeginTx(persistir, nil)
	if err != nil {
		return mensagemSaida{}, err
	}
	defer envio.Rollback()
	atual, err := canalAtivo(persistir, envio, academia)
	var providerID string
	if err == nil && atual.id == c.id {
		var permitido bool
		err = envio.QueryRowContext(persistir, `SELECT s.bloqueio IS NULL AND coalesce(c.responsavel_id=$3,false)
            AND EXISTS(SELECT 1 FROM wa_equipe WHERE academia_id=$1 AND usuario_id=$3)
            FROM wa_conversas c JOIN wa_situacao_conversas s ON s.academia_id=c.academia_id AND s.conversa_id=c.id
            WHERE c.academia_id=$1 AND c.id=$2 FOR SHARE OF c`, academia, conversa, usuario).Scan(&permitido)
		if err != nil {
			return mensagemSaida{}, err
		}
		if ehAgente && permitido {
			if err = validarEnvioAssistente(persistir, envio, academia, usuario, conversa, chave, telefone); err != nil {
				permitido = false
			}
		}
		if ficha != nil && permitido {
			if err = validarEnvioTriagem(persistir, envio, ficha); err != nil {
				permitido = false
			}
		}
		if !permitido || ctx.Err() != nil {
			err = errRecusado
		} else if err = verificarOptOut(persistir, envio, academia, telefone); errors.Is(err, errConflito) {
			err = errRecusado
		} else if err == nil {
			providerID, err = s.enviar(ctx, atual, academia, telefone, map[string]any{"type": "text", "text": map[string]string{"body": conteudo}})
		}
	} else if err == nil || errors.Is(err, errConflito) {
		err = errRecusado
	}
	status := "incerta"
	var provedor any
	if err == nil {
		status = "enviada"
		provedor = providerID
	} else if errors.Is(err, errRecusado) {
		status = "falha"
	}
	if providerID != "" {
		if err = travarStatus(persistir, envio, academia, c.id, providerID); err != nil {
			return mensagemSaida{}, err
		}
	}
	// O contexto do cliente pode ter expirado. A reserva já existe para replay seguro.
	err = envio.QueryRowContext(persistir, `UPDATE wa_mensagens SET estado=$3,provedor_id=$4,atualizada_em=clock_timestamp()
        WHERE academia_id=$1 AND id=$2 RETURNING id,conversa_id,estado,provedor_id,ocorrida_em`,
		academia, m.ID, status, provedor).Scan(&m.ID, &m.Conversa, &m.Estado, &m.Provedor, &m.Ocorrida)
	if err != nil {
		return mensagemSaida{}, erroBanco(err)
	}
	if err = aplicarStatusPendente(persistir, envio, academia, c.id, providerID); err != nil {
		return mensagemSaida{}, err
	}
	m, err = lerSaida(envio.QueryRowContext(persistir, `SELECT id,conversa_id,estado,provedor_id,ocorrida_em FROM wa_mensagens WHERE academia_id=$1 AND id=$2`, academia, m.ID))
	if err != nil {
		return mensagemSaida{}, err
	}
	if ficha != nil && (m.Estado == "enviada" || m.Estado == "entregue" || m.Estado == "lida") {
		_, err = envio.ExecContext(persistir, "UPDATE triagens_treino SET envio='enviado' WHERE academia_id=$1 AND aluno_id=$2 AND versao=$3 AND envio='pendente'", academia, ficha.Aluno, ficha.Versao)
		if err != nil {
			return mensagemSaida{}, err
		}
	}
	if err = envio.Commit(); err != nil {
		return mensagemSaida{}, err
	}
	return m, nil
}

func chaveValida(s string) bool {
	return len(s) > 0 && len(s) <= 128 && !strings.ContainsFunc(s, func(r rune) bool {
		return !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '-' || r == '_' || r == '.' || r == ':')
	})
}
