package whatsapp

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image/png"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"

	"treinopp/backend/internal/ambienteqa"
)

type configuracaoEvolution struct {
	origem, chave, webhook, segredo string
}

var nomeInstancia = regexp.MustCompile(`^tp_[a-f0-9]{32}$`)
var errVinculoEvolution = errors.New("instância Evolution sem vínculo ativo")

func origemEvolution(valor string, permitirLoopback bool) bool {
	u, err := url.Parse(valor)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" ||
		(u.Path != "" && u.Path != "/") || u.RawPath != "" {
		return false
	}
	ip := net.ParseIP(u.Hostname())
	if !permitirLoopback && (strings.EqualFold(u.Hostname(), "localhost") ||
		strings.HasSuffix(strings.ToLower(u.Hostname()), ".localhost") ||
		ip != nil && (ip.IsLoopback() || ip.IsPrivate() || ip.IsUnspecified() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast())) {
		return false
	}
	if u.Scheme == "https" {
		return true
	}
	return permitirLoopback && u.Scheme == "http" && (u.Hostname() == "localhost" || ip != nil && ip.IsLoopback())
}

func lerEvolution() (configuracaoEvolution, error) {
	c := configuracaoEvolution{
		origem: os.Getenv("EVOLUTION_URL"), chave: os.Getenv("EVOLUTION_API_KEY"),
		webhook: os.Getenv("EVOLUTION_WEBHOOK_ORIGIN"), segredo: os.Getenv("EVOLUTION_WEBHOOK_SECRET"),
	}
	if c == (configuracaoEvolution{}) {
		// A porta de ensaio também precisa ser recusada no binário normal.
		if _, err := ambienteqa.Origem("EVOLUTION_QA_PORT", ""); err != nil {
			return c, err
		}
		return c, nil
	}
	if !origemEvolution(c.origem, true) || !origemEvolution(c.webhook, false) ||
		!tokenValido(c.chave) || !segredoForte(c.segredo) ||
		strings.ContainsAny(c.segredo, " \t\r\n\x00") {
		return c, errors.New("configuração Evolution inválida")
	}
	var err error
	c.origem, err = ambienteqa.Origem("EVOLUTION_QA_PORT", strings.TrimRight(c.origem, "/"))
	c.webhook = strings.TrimRight(c.webhook, "/")
	return c, err
}

func segredoForte(s string) bool {
	if len(s) < 32 || len(s) > 4096 {
		return false
	}
	distintos := map[byte]bool{}
	for i := 0; i < len(s); i++ {
		distintos[s[i]] = true
	}
	return len(distintos) >= 8
}

func (s *Servico) disponivelEvolution() bool {
	return s != nil && s.evolution.origem != "" && s.evolution.chave != "" && s.evolution.webhook != "" && s.evolution.segredo != ""
}

func (s *Servico) estadoInicial() estadoCanal {
	e, o := s.disponivelEvolution(), s.disponivel()
	p := "evolution"
	if !e && o {
		p = "oficial"
	}
	return estadoCanal{Disponivel: e || o, Provedor: p, DisponivelEvolution: e, DisponivelOficial: o}
}

// A assinatura vincula a rota ao espaço e à tentativa persistida.
// A entrada é o JSON UTF-8 ["treinopp-evolution:v1","<academia>","<instancia>"].
func (s *Servico) segredoEvolution(academia int64, instancia string) string {
	dados, _ := json.Marshal([]string{"treinopp-evolution:v1", strconv.FormatInt(academia, 10), instancia})
	h := hmac.New(sha256.New, []byte(s.evolution.segredo))
	_, _ = h.Write(dados)
	return base64.RawURLEncoding.EncodeToString(h.Sum(nil))
}

func novaInstancia() (string, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return "tp_" + hex.EncodeToString(b[:]), nil
}

// Nenhum destino ou credencial é recebido do cliente.
func (s *Servico) chamarEvolution(ctx context.Context, method, caminho string, entrada, saida any) error {
	if !s.disponivelEvolution() {
		return errIndisponivel
	}
	var body io.Reader
	if entrada != nil {
		b, err := json.Marshal(entrada)
		if err != nil {
			return errDados
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, s.evolution.origem+caminho, body)
	if err != nil {
		return errIndisponivel
	}
	req.Header.Set("apikey", s.evolution.chave)
	if entrada != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := s.client.Do(req)
	if err != nil {
		return errIndisponivel
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 && res.StatusCode < 500 && res.StatusCode != 408 && res.StatusCode != 429 {
		return errRecusado
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return errIndisponivel
	}
	dados, err := io.ReadAll(io.LimitReader(res.Body, (1<<20)+1))
	if err != nil || len(dados) > 1<<20 || saida != nil && json.Unmarshal(dados, saida) != nil {
		return errIndisponivel
	}
	return nil
}

type instanciaEvolution struct {
	Name             string `json:"name"`
	InstanceName     string `json:"instanceName"`
	OwnerJid         string `json:"ownerJid"`
	ConnectionStatus string `json:"connectionStatus"`
}

func (s *Servico) buscarInstancia(ctx context.Context, nome string) (*instanciaEvolution, error) {
	if !nomeInstancia.MatchString(nome) {
		return nil, errDados
	}
	var lista []instanciaEvolution
	if err := s.chamarEvolution(ctx, "GET", "/instance/fetchInstances?instanceName="+nome, nil, &lista); err != nil {
		return nil, err
	}
	var encontrada *instanciaEvolution
	for i := range lista {
		if lista[i].Name == nome || lista[i].InstanceName == nome {
			if encontrada != nil {
				return nil, errIndisponivel
			}
			encontrada = &lista[i]
		}
	}
	return encontrada, nil
}

func (s *Servico) estadoRemotoEvolution(ctx context.Context, nome string) (string, error) {
	if !nomeInstancia.MatchString(nome) {
		return "", errDados
	}
	var conexao struct {
		Instance struct {
			Name  string `json:"instanceName"`
			State string `json:"state"`
		} `json:"instance"`
	}
	if err := s.chamarEvolution(ctx, "GET", "/instance/connectionState/"+nome, nil, &conexao); err != nil {
		return "", err
	}
	if conexao.Instance.Name != "" && conexao.Instance.Name != nome {
		return "", errIndisponivel
	}
	return conexao.Instance.State, nil
}

func telefoneEvolution(jid string) string {
	partes := strings.Split(jid, "@")
	if len(partes) != 2 || partes[1] != "s.whatsapp.net" && partes[1] != "c.us" {
		return ""
	}
	// O identificador do dispositivo pode acompanhar o número.
	numero := strings.Split(partes[0], ":")[0]
	telefone := "+" + numero
	if !telefoneE164.MatchString(telefone) {
		return ""
	}
	return telefone
}

func qrPNG(valor string) string {
	const prefixo = "data:image/png;base64,"
	valor = strings.TrimPrefix(valor, prefixo)
	if len(valor) == 0 || len(valor) > 512*1024 {
		return ""
	}
	dados, err := base64.StdEncoding.Strict().DecodeString(valor)
	if err != nil {
		return ""
	}
	c, err := png.DecodeConfig(bytes.NewReader(dados))
	if err != nil || c.Width < 1 || c.Height < 1 || c.Width > 2048 || c.Height > 2048 {
		return ""
	}
	if _, err = png.Decode(bytes.NewReader(dados)); err != nil {
		return ""
	}
	return prefixo + valor
}

func (s *Servico) webhookEvolution(academia int64, nome string) map[string]any {
	return map[string]any{
		"enabled":  true,
		"url":      s.evolution.webhook + "/whatsapp/evolution/webhook/" + strconv.FormatInt(academia, 10),
		"byEvents": false, "base64": false,
		"events":  []string{"CONNECTION_UPDATE", "MESSAGES_UPSERT", "MESSAGES_UPDATE"},
		"headers": map[string]string{"X-Treinopp-Evolution-Secret": s.segredoEvolution(academia, nome)},
	}
}

type webhookRemoto struct {
	Enabled bool              `json:"enabled"`
	URL     string            `json:"url"`
	Headers map[string]string `json:"headers"`
	Events  []string          `json:"events"`
}

func (s *Servico) webhookCorreto(ctx context.Context, academia int64, nome string) (bool, error) {
	var resposta struct {
		webhookRemoto
		Webhook *webhookRemoto `json:"webhook"`
	}
	if err := s.chamarEvolution(ctx, "GET", "/webhook/find/"+nome, nil, &resposta); err != nil {
		return false, err
	}
	atual := resposta.webhookRemoto
	if resposta.Webhook != nil {
		atual = *resposta.Webhook
	}
	secret := ""
	for k, v := range atual.Headers {
		if strings.EqualFold(k, "X-Treinopp-Evolution-Secret") {
			secret = v
		}
	}
	tem := map[string]bool{}
	for _, e := range atual.Events {
		tem[strings.ToUpper(e)] = true
	}
	webhook := s.webhookEvolution(academia, nome)
	return atual.Enabled && atual.URL == webhook["url"] && hmac.Equal([]byte(secret), []byte(s.segredoEvolution(academia, nome))) &&
		tem["CONNECTION_UPDATE"] && tem["MESSAGES_UPSERT"] && tem["MESSAGES_UPDATE"], nil
}

func (s *Servico) garantirWebhook(ctx context.Context, academia int64, nome string) error {
	correto, err := s.webhookCorreto(ctx, academia, nome)
	if err != nil || correto {
		return err
	}
	var atualizado map[string]any
	if err = s.chamarEvolution(ctx, "POST", "/webhook/set/"+nome, map[string]any{"webhook": s.webhookEvolution(academia, nome)}, &atualizado); err != nil {
		return err
	}
	correto, err = s.webhookCorreto(ctx, academia, nome)
	if err != nil {
		return err
	}
	if !correto {
		return errIndisponivel
	}
	return nil
}

// parear reserva a tentativa antes de criar a instância remota. Uma resposta
// perdida reutiliza o nome reservado e consulta a instância antes de criar.
func (s *Servico) parearEvolution(ctx context.Context, db *sql.DB, academia int64) (estadoCanal, error) {
	if !s.disponivelEvolution() {
		return estadoCanal{}, errIndisponivel
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return estadoCanal{}, err
	}
	defer tx.Rollback()
	if err = travarAcademia(ctx, tx, academia); err != nil {
		return estadoCanal{}, err
	}
	var provedor, nome string
	err = tx.QueryRowContext(ctx, `SELECT provedor,coalesce(evolution_instancia,'') FROM wa_canais WHERE academia_id=$1 AND ativo`, academia).
		Scan(&provedor, &nome)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return estadoCanal{}, err
	}
	if err == nil && provedor != "evolution" {
		return estadoCanal{}, errConflito
	}
	if errors.Is(err, sql.ErrNoRows) {
		nome, err = novaInstancia()
		if err != nil {
			return estadoCanal{}, err
		}
		_, err = tx.ExecContext(ctx, `INSERT INTO wa_canais(academia_id,provedor,evolution_instancia,evolution_estado,telefone)
			VALUES ($1,'evolution',$2,'criando','')`, academia, nome)
		if err != nil {
			return estadoCanal{}, erroBanco(err)
		}
	}
	if err = tx.Commit(); err != nil {
		return estadoCanal{}, err
	}
	return s.sincronizarEvolution(ctx, db, academia, nome, true)
}

func (s *Servico) sincronizarEvolution(ctx context.Context, db *sql.DB, academia int64, nome string, parear bool) (estadoCanal, error) {
	if !s.disponivelEvolution() || !nomeInstancia.MatchString(nome) {
		return estadoCanal{}, errIndisponivel
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return estadoCanal{}, err
	}
	defer tx.Rollback()
	if err = travarAcademia(ctx, tx, academia); err != nil {
		return estadoCanal{}, err
	}
	var estado, telefone string
	err = tx.QueryRowContext(ctx, `SELECT evolution_estado,telefone FROM wa_canais
		WHERE academia_id=$1 AND evolution_instancia=$2 AND provedor='evolution' AND ativo FOR UPDATE`, academia, nome).
		Scan(&estado, &telefone)
	if errors.Is(err, sql.ErrNoRows) {
		return estadoCanal{}, errors.Join(errConflito, errVinculoEvolution)
	}
	if err != nil {
		return estadoCanal{}, err
	}
	instancia, err := s.buscarInstancia(ctx, nome)
	if err != nil {
		return estadoCanal{}, err
	}
	var qrCriacao string
	if instancia == nil && parear {
		webhook := s.webhookEvolution(academia, nome)
		// A criação usa os nomes de campos aceitos pelo endpoint instance/create.
		delete(webhook, "enabled")
		delete(webhook, "byEvents")
		webhook["webhook_by_events"] = false
		criar := map[string]any{"instanceName": nome, "qrcode": true, "integration": "WHATSAPP-BAILEYS",
			"groupsIgnore": true, "webhook": webhook}
		var resposta struct {
			Base64 string `json:"base64"`
			QR     struct {
				Base64 string `json:"base64"`
			} `json:"qrcode"`
		}
		if err = s.chamarEvolution(ctx, "POST", "/instance/create", criar, &resposta); err != nil {
			return estadoCanal{}, err
		}
		qrCriacao = resposta.QR.Base64
		if qrCriacao == "" {
			qrCriacao = resposta.Base64
		}
		instancia, err = s.buscarInstancia(ctx, nome)
		if err != nil {
			return estadoCanal{}, err
		}
	}
	if instancia == nil {
		return estadoCanal{}, errIndisponivel
	}
	if err = s.garantirWebhook(ctx, academia, nome); err != nil {
		return estadoCanal{}, err
	}
	conexao, err := s.estadoRemotoEvolution(ctx, nome)
	if err != nil {
		return estadoCanal{}, err
	}
	estado = "conectando"
	if conexao == "open" {
		confirmado := telefoneEvolution(instancia.OwnerJid)
		if telefone != "" && confirmado != "" && telefone != confirmado {
			if _, err = tx.ExecContext(ctx, `UPDATE wa_canais SET ativo=false,evolution_estado='desconectado',
				atualizado_em=clock_timestamp() WHERE academia_id=$1 AND evolution_instancia=$2 AND ativo`, academia, nome); err != nil {
				return estadoCanal{}, err
			}
			if err = tx.Commit(); err != nil {
				return estadoCanal{}, err
			}
			return estadoCanal{}, errConflito
		}
		if confirmado != "" {
			telefone = confirmado
			estado = "conectado"
		}
	}
	if _, err = tx.ExecContext(ctx, `UPDATE wa_canais SET evolution_estado=$3,telefone=$4,atualizado_em=clock_timestamp()
		WHERE academia_id=$1 AND evolution_instancia=$2 AND ativo`, academia, nome, estado, telefone); err != nil {
		return estadoCanal{}, erroBanco(err)
	}
	v := s.estadoInicial()
	v.Provedor, v.Estado, v.Telefone, v.Conectado = "evolution", estado, telefone, estado == "conectado"
	if parear && !v.Conectado {
		var resposta struct {
			Base64 string `json:"base64"`
			QR     struct {
				Base64 string `json:"base64"`
			} `json:"qrcode"`
		}
		entrada := qrCriacao
		if entrada == "" {
			if err = s.chamarEvolution(ctx, "GET", "/instance/connect/"+nome, nil, &resposta); err != nil {
				return estadoCanal{}, err
			}
			entrada = resposta.QR.Base64
		}
		if entrada == "" {
			entrada = resposta.Base64
		}
		v.QR = qrPNG(entrada)
		if entrada != "" && v.QR == "" {
			return estadoCanal{}, errIndisponivel
		}
	}
	if err = tx.Commit(); err != nil {
		return estadoCanal{}, erroBanco(err)
	}
	return v, nil
}
