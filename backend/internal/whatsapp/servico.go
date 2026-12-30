package whatsapp

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"

	"treinopp/backend/internal/ambienteqa"
)

var (
	errDados        = errors.New("dados inválidos")
	errAcesso       = errors.New("acesso negado")
	errConflito     = errors.New("conflito")
	errIndisponivel = errors.New("whatsapp indisponível")
	errAssinatura   = errors.New("assinatura inválida")
	idMeta          = regexp.MustCompile(`^[1-9][0-9]{0,29}$`)
	versaoMeta      = regexp.MustCompile(`^v[0-9]{1,3}\.[0-9]{1,2}$`)
	telefoneE164    = regexp.MustCompile(`^\+[1-9][0-9]{9,14}$`)
)

type Servico struct {
	appSecret, verifyToken, versao, origem string
	aead                                   cipher.AEAD
	client                                 *http.Client
	evolution                              configuracaoEvolution
}

func Novo() (*Servico, error) {
	origem, err := ambienteqa.Origem("WA_QA_PORT", "https://graph.facebook.com")
	if err != nil {
		return nil, err
	}
	versao := os.Getenv("WA_GRAPH_VERSION")
	if versao == "" {
		versao = "v26.0"
	}
	if !versaoMeta.MatchString(versao) {
		return nil, errors.New("versão WhatsApp inválida")
	}
	s := &Servico{appSecret: os.Getenv("WA_APP_SECRET"), verifyToken: os.Getenv("WA_VERIFY_TOKEN"),
		versao: versao, origem: origem, client: &http.Client{Timeout: 8 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	s.evolution, err = lerEvolution()
	if err != nil {
		return nil, err
	}
	chave := os.Getenv("WA_TOKEN_KEY")
	if chave == "" {
		return s, nil
	}
	key, err := base64.StdEncoding.DecodeString(chave)
	if err != nil || len(key) != 32 {
		return nil, errors.New("chave WhatsApp inválida")
	}
	bloco, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	s.aead, err = cipher.NewGCM(bloco)
	return s, err
}

func (s *Servico) disponivel() bool {
	return s != nil && s.aead != nil && s.appSecret != "" && s.verifyToken != ""
}

func (s *Servico) cifrar(academia int64, numero, token string) ([]byte, error) {
	nonce := make([]byte, s.aead.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	return s.aead.Seal(nonce, nonce, []byte(token), []byte(fmt.Sprintf("wa:%d:%s", academia, numero))), nil
}

func (s *Servico) decifrar(academia int64, numero string, dado []byte) (string, error) {
	if !s.disponivel() || len(dado) < s.aead.NonceSize() {
		return "", errIndisponivel
	}
	n := s.aead.NonceSize()
	v, err := s.aead.Open(nil, dado[:n], dado[n:], []byte(fmt.Sprintf("wa:%d:%s", academia, numero)))
	if err != nil {
		return "", errIndisponivel
	}
	return string(v), nil
}

// chamar limita o corpo e nunca expõe respostas ou credenciais do provedor.
func (s *Servico) chamar(ctx context.Context, method, path, token string, input, output any) error {
	var body io.Reader
	if input != nil {
		b, err := json.Marshal(input)
		if err != nil {
			return errDados
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, s.origem+"/"+s.versao+"/"+path, body)
	if err != nil {
		return errIndisponivel
	}
	req.Header.Set("Authorization", "Bearer "+token)
	if input != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := s.client.Do(req)
	if err != nil {
		return errIndisponivel
	}
	defer res.Body.Close()
	if res.StatusCode >= 400 && res.StatusCode < 500 && res.StatusCode != 408 {
		return errRecusado
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return errIndisponivel
	}
	dados, err := io.ReadAll(io.LimitReader(res.Body, (1<<20)+1))
	if err != nil || len(dados) > 1<<20 || json.Unmarshal(dados, output) != nil {
		return errIndisponivel
	}
	return nil
}

func tokenValido(s string) bool {
	return len(s) >= 8 && len(s) <= 4096 && !strings.ContainsAny(s, " \t\r\n\x00")
}

func normalizarTelefone(s string) string {
	var b strings.Builder
	for _, c := range strings.TrimSpace(s) {
		if c >= '0' && c <= '9' {
			b.WriteRune(c)
		} else if !strings.ContainsRune("+ ()-.", c) {
			return ""
		}
	}
	n := b.String()
	if (len(n) == 10 || len(n) == 11) && !strings.HasPrefix(strings.TrimSpace(s), "+") {
		n = "55" + n
	}
	n = "+" + n
	if !telefoneE164.MatchString(n) {
		return ""
	}
	return n
}

type configuracao struct {
	WABA   string `json:"wabaId"`
	Numero string `json:"phoneNumberId"`
	Token  string `json:"token"`
}

type estadoCanal struct {
	Disponivel          bool   `json:"disponivel"`
	Conectado           bool   `json:"conectado"`
	Provedor            string `json:"provedor"`
	DisponivelEvolution bool   `json:"disponivelEvolution"`
	DisponivelOficial   bool   `json:"disponivelOficial"`
	Estado              string `json:"estado,omitempty"`
	WABA                string `json:"wabaId,omitempty"`
	Numero              string `json:"phoneNumberId,omitempty"`
	Telefone            string `json:"telefone,omitempty"`
	QR                  string `json:"qrCode,omitempty"`
}

// verificarNumero exige que o número apareça na conta informada, inclusive nas páginas seguintes.
func (s *Servico) verificarNumero(ctx context.Context, c configuracao) (string, error) {
	if !s.disponivel() {
		return "", errIndisponivel
	}
	if !idMeta.MatchString(c.WABA) || !idMeta.MatchString(c.Numero) || !tokenValido(c.Token) {
		return "", errDados
	}
	cursor := ""
	vistos := map[string]bool{}
	for pagina := 0; pagina < 100; pagina++ {
		q := url.Values{"fields": {"id,display_phone_number"}, "limit": {"100"}}
		if cursor != "" {
			q.Set("after", cursor)
		}
		var resposta struct {
			Data []struct {
				ID       string `json:"id"`
				Telefone string `json:"display_phone_number"`
			} `json:"data"`
			Paging struct {
				Next    string `json:"next"`
				Cursors struct {
					After string `json:"after"`
				} `json:"cursors"`
			} `json:"paging"`
		}
		if err := s.chamar(ctx, "GET", c.WABA+"/phone_numbers?"+q.Encode(), c.Token, nil, &resposta); err != nil {
			return "", errIndisponivel
		}
		for _, numero := range resposta.Data {
			if numero.ID == c.Numero {
				tel := normalizarTelefone(numero.Telefone)
				if tel == "" {
					return "", errIndisponivel
				}
				return tel, nil
			}
		}
		cursor = resposta.Paging.Cursors.After
		if resposta.Paging.Next == "" {
			return "", errDados
		}
		if cursor == "" || len(cursor) > 1024 || vistos[cursor] {
			return "", errIndisponivel
		}
		vistos[cursor] = true
	}
	return "", errIndisponivel
}
