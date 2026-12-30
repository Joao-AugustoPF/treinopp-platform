// Package nacional produz e envia a DPS do serviço contratado em cada espaço.
// O ambiente e a origem da SEFIN nunca são escolhidos pelo navegador.
package nacional

import (
	"bytes"
	"crypto/cipher"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata"
	"unicode"
	"unicode/utf8"

	"treinopp/backend/internal/ambienteqa"
)

var (
	ErrConfiguracao  = errors.New("emissor não configurado")
	ErrDados         = errors.New("dados fiscais incompletos")
	ErrRejeitada     = errors.New("declaração rejeitada pelo emissor")
	ErrNaoEncontrada = errors.New("declaração não localizada")
	ErrPendente      = errors.New("emissão ainda não confirmada")
)

const (
	producao    = "producao"
	homologacao = "homologacao"
)

type Perfil struct {
	AcademiaID     int64  `json:"academiaId"`
	Ambiente       string `json:"ambiente"`
	Serie          string `json:"serie"`
	PrimeiroNumero int64  `json:"primeiroNumero"`
	Documento      string `json:"documento"`
}

type cadastro struct {
	Perfil
	Certificado string `json:"certificado"`
	Chave       string `json:"chave"`
	Parametros
}

type Parametros struct {
	Nome       string    `json:"nome"`
	Inscricao  string    `json:"inscricaoMunicipal"`
	Municipio  string    `json:"municipio"`
	CEP        string    `json:"cep"`
	Logradouro string    `json:"logradouro"`
	Numero     string    `json:"numero"`
	Bairro     string    `json:"bairro"`
	Simples    string    `json:"opSimpNac"`
	Especial   string    `json:"regEspTrib"`
	Servico    string    `json:"cTribNac"`
	Municipal  string    `json:"cTribMun"`
	NBS        string    `json:"cNBS"`
	Aliquota   int       `json:"aliquotaCentesimos"`
	Retido     bool      `json:"retido"`
	Layout     string    `json:"layout"`
	IBS        *tributos `json:"ibsCbs,omitempty"`
}

type tributos struct {
	Consumidor string `json:"indFinal"`
	Operacao   string `json:"cIndOp"`
	Destino    string `json:"indDest"`
	CST        string `json:"CST"`
	Classe     string `json:"cClassTrib"`
}

type emissor struct {
	cadastro
	certificado tls.Certificate
	cliente     *http.Client
	origem      string
}

type Cliente struct {
	producaoPainel map[int64]bool
	emissores      map[int64]*emissor
	ensaio         *emissor
	cofre          cipher.AEAD
	raizes         *x509.CertPool
	origemEnsaio   string
}

func digitos(s string, n int) bool {
	if len(s) != n || n < 1 {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}
func texto(s string, max int) bool {
	return strings.TrimSpace(s) != "" && utf8.ValidString(s) && utf8.RuneCountInString(s) <= max && strings.IndexFunc(s, unicode.IsControl) < 0
}

var documento = regexp.MustCompile(`^(?:[0-9]{11}|[A-Z0-9]{12}[0-9]{2})$`)

func (p cadastro) valido() bool {
	if p.AcademiaID < 1 || (p.Ambiente != producao && p.Ambiente != homologacao) || (p.Layout != "1.01" && p.Layout != "NT009") ||
		p.PrimeiroNumero < 1 || p.PrimeiroNumero > 999999999999999 || !digitos(p.Serie, len(p.Serie)) || len(p.Serie) > 5 || !documento.MatchString(p.Documento) ||
		!texto(p.Nome, 150) || (p.Inscricao != "" && !texto(p.Inscricao, 15)) || !digitos(p.Municipio, 7) || !digitos(p.CEP, 8) || !texto(p.Logradouro, 255) || !texto(p.Numero, 60) || !texto(p.Bairro, 60) {
		return false
	}
	if !digitos(p.Servico, 6) || p.Municipal != "" && !digitos(p.Municipal, 3) || p.NBS != "" && !digitos(p.NBS, 9) || !digitos(p.Especial, 1) || !digitos(p.Simples, 1) || !strings.Contains("123", p.Simples) || p.Aliquota < 0 || p.Aliquota > 10000 || (p.Simples == "2" && p.Retido) {
		return false
	}
	t := p.IBS
	// Só atendemos o caso em que o próprio tomador é destinatário do serviço.
	return t == nil || (p.Simples != "2" && (t.Consumidor == "0" || t.Consumidor == "1") && digitos(t.Operacao, 6) && t.Destino == "0" && digitos(t.CST, 3) && digitos(t.Classe, 6))
}

// Novo aceita caminhos de certificados e de chaves PEM exclusivamente da
// configuração de inicialização. Nenhum caminho é fornecido pela requisição.
func Novo() (*Cliente, error) {
	c := &Cliente{emissores: make(map[int64]*emissor), producaoPainel: map[int64]bool{}}
	if ids := strings.TrimSpace(os.Getenv("NFSE_A1_PRODUCAO")); ids != "" {
		for _, item := range strings.Split(ids, ",") {
			id, err := strconv.ParseInt(strings.TrimSpace(item), 10, 64)
			if err != nil || id < 1 {
				return nil, ErrConfiguracao
			}
			c.producaoPainel[id] = true
		}
	}
	if chave := os.Getenv("NFSE_CHAVE"); chave != "" {
		var err error
		c.cofre, err = abrirCofre(chave)
		if err != nil {
			return nil, ErrConfiguracao
		}
		if caminho := os.Getenv("NFSE_RAIZES"); caminho != "" {
			raizes, err := os.ReadFile(caminho)
			c.raizes = x509.NewCertPool()
			if err != nil || !c.raizes.AppendCertsFromPEM(raizes) {
				return nil, ErrConfiguracao
			}
		}
	}
	if os.Getenv("NFSE_QA_PORT") != "" {
		origem, err := ambienteqa.Origem("NFSE_QA_PORT", "")
		if err != nil || os.Getenv("NFSE_EMISSORES") != "" {
			return nil, ErrConfiguracao
		}
		return c, configurarEnsaio(c, origem)
	}
	path := os.Getenv("NFSE_EMISSORES")
	if path == "" {
		return c, nil
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, ErrConfiguracao
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, 4<<20))
	if err != nil || len(b) >= 4<<20 {
		return nil, ErrConfiguracao
	}
	var cadastros []cadastro
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&cadastros) != nil || d.Decode(new(any)) != io.EOF {
		return nil, ErrConfiguracao
	}
	series := map[string]bool{}
	for _, p := range cadastros {
		numero, err := strconv.Atoi(p.Serie)
		ref := p.Ambiente + ":" + p.Documento + ":" + strconv.Itoa(numero)
		if !p.valido() || err != nil || series[ref] || c.emissores[p.AcademiaID] != nil {
			return nil, ErrConfiguracao
		}
		series[ref] = true
		par, err := tls.LoadX509KeyPair(p.Certificado, p.Chave)
		if err != nil || !certificadoValido(par, time.Now()) {
			return nil, ErrConfiguracao
		}
		origem := origemHomologacao
		if p.Ambiente == producao {
			origem = origemProducao
		}
		c.emissores[p.AcademiaID] = &emissor{p, par, transporte(par), origem}
	}
	return c, nil
}

func transporte(par tls.Certificate) *http.Client {
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.Proxy = nil
	tr.TLSClientConfig = &tls.Config{Certificates: []tls.Certificate{par}, MinVersion: tls.VersionTLS12}
	return &http.Client{Transport: tr, Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}
func certificadoValido(p tls.Certificate, agora time.Time) bool {
	key, ok := p.PrivateKey.(*rsa.PrivateKey)
	return ok && key.N.BitLen() >= 2048 && p.Leaf != nil && !agora.Before(p.Leaf.NotBefore) && agora.Before(p.Leaf.NotAfter)
}
func (c *Cliente) emissor(academia int64) *emissor {
	if c == nil || academia < 1 {
		return nil
	}
	if c.ensaio != nil {
		e := *c.ensaio
		e.AcademiaID = academia
		e.Documento = fmt.Sprintf("%014d", academia)
		return &e
	}
	return c.emissores[academia]
}
func (c *Cliente) Perfil(academia int64) (Perfil, bool) {
	e := c.emissor(academia)
	if e == nil || !certificadoValido(e.certificado, time.Now()) {
		return Perfil{}, false
	}
	p := e.Perfil
	p.AcademiaID = academia
	return p, true
}
