package nacional

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"software.sslmate.com/src/go-pkcs12"
)

const origemHomologacao = "https://sefin.producaorestrita.nfse.gov.br/SefinNacional"
const origemProducao = "https://sefin.nfse.gov.br/SefinNacional"
const limiteA1 = 512 << 10

var (
	ErrArquivo  = errors.New("arquivo A1 ou senha inválidos")
	ErrTitular  = errors.New("titular do certificado diferente do prestador")
	ErrValidade = errors.New("certificado fora da validade")
	ErrCadeia   = errors.New("cadeia do certificado não reconhecida")
)

// DadosA1 é a lista de campos aceitos do painel. Identidade do espaço,
// ambiente, URLs e caminhos de arquivo nunca fazem parte da entrada.
type DadosA1 struct {
	Documento      string `json:"documento"`
	Serie          string `json:"serie"`
	PrimeiroNumero int64  `json:"primeiroNumero"`
	Parametros
}

func (d DadosA1) cadastro(a int64) cadastro {
	return cadastro{Perfil: Perfil{AcademiaID: a, Ambiente: homologacao, Serie: d.Serie, PrimeiroNumero: d.PrimeiroNumero, Documento: d.Documento}, Parametros: d.Parametros}
}

type pacoteA1 struct {
	Producao bool
	Dados    DadosA1
	Cadeia   [][]byte
	Privada  []byte
}

// A lista do operador só define o destino de uma NOVA importação. Uma credencial
// já cadastrada em homologação nunca migra automaticamente para produção.
func (c *Cliente) ProducaoPainel(a int64) bool {
	return c.ModoCadastro(a) == "painel" && c.producaoPainel[a]
}

func abrirCofre(chave string) (cipher.AEAD, error) {
	raw, err := base64.StdEncoding.DecodeString(chave)
	if err != nil || len(raw) != 32 {
		return nil, ErrConfiguracao
	}
	bloco, err := aes.NewCipher(raw)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCMWithRandomNonce(bloco)
}

func contextoA1(a int64) []byte {
	return []byte(fmt.Sprintf("treinopp:nfse:a1:v1:%d", a))
}

func (c *Cliente) ModoCadastro(a int64) string {
	if c != nil && c.emissores[a] != nil {
		return "operador"
	}
	if c == nil || c.cofre == nil {
		return "indisponivel"
	}
	return "painel"
}

func (c *Cliente) Validade(a int64) *time.Time {
	e := c.emissor(a)
	if e == nil || e.certificado.Leaf == nil {
		return nil
	}
	return &e.certificado.Leaf.NotAfter
}

func titular(cert *x509.Certificate, doc string) bool {
	cn := cert.Subject.CommonName
	pos := strings.LastIndexByte(cn, ':')
	if pos >= 0 {
		return strings.EqualFold(strings.TrimSpace(cn[pos+1:]), doc)
	}
	return strings.EqualFold(cert.Subject.SerialNumber, doc)
}

// A senha só é usada para abrir o PKCS#12 durante a importação. A API
// persiste apenas o material necessário para assinar e autenticar a DPS.
func (c *Cliente) Proteger(a int64, d DadosA1, pfx []byte, senha string) ([]byte, error) {
	if c.ModoCadastro(a) != "painel" {
		return nil, ErrConfiguracao
	}
	if !d.cadastro(a).valido() {
		return nil, ErrDados
	}
	if len(pfx) == 0 || len(pfx) > limiteA1 || len(senha) == 0 || len(senha) > 512 {
		return nil, ErrArquivo
	}
	chave, cert, outras, err := pkcs12.DecodeChain(pfx, senha)
	k, ok := chave.(*rsa.PrivateKey)
	if err != nil || cert == nil || !ok || k.N.BitLen() < 2048 || !k.PublicKey.Equal(cert.PublicKey) || cert.IsCA ||
		(cert.KeyUsage != 0 && cert.KeyUsage&x509.KeyUsageDigitalSignature == 0) {
		return nil, ErrArquivo
	}
	if agora := time.Now(); agora.Before(cert.NotBefore) || !agora.Before(cert.NotAfter) {
		return nil, ErrValidade
	}
	if !titular(cert, d.Documento) {
		return nil, ErrTitular
	}
	// Certificados incluídos no arquivo podem ser intermediários, nunca
	// âncoras de confiança. O simulador local só existe na build de QA.
	if c.origemEnsaio == "" {
		intermediarias := x509.NewCertPool()
		for _, ca := range outras {
			intermediarias.AddCert(ca)
		}
		if _, err = cert.Verify(x509.VerifyOptions{Roots: c.raizes, Intermediates: intermediarias, KeyUsages: []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}}); err != nil {
			return nil, ErrCadeia
		}
	}
	pacote := pacoteA1{Producao: c.ProducaoPainel(a), Dados: d, Cadeia: [][]byte{cert.Raw}, Privada: x509.MarshalPKCS1PrivateKey(k)}
	defer clear(pacote.Privada)
	for _, ca := range outras {
		pacote.Cadeia = append(pacote.Cadeia, ca.Raw)
	}
	b, err := json.Marshal(pacote)
	if err != nil {
		return nil, err
	}
	defer clear(b)
	if len(b)+c.cofre.Overhead() > 1<<20 {
		return nil, ErrArquivo
	}
	return c.cofre.Seal(nil, nil, b, contextoA1(a)), nil
}

// Um cliente imutável por operação evita uso de uma chave diferente entre
// reservar, assinar e transmitir, inclusive com várias réplicas da API.
func (c *Cliente) Abrir(a int64, conteudo []byte) (*Cliente, *DadosA1, error) {
	if c.ModoCadastro(a) != "painel" || len(conteudo) < c.cofre.Overhead() {
		return nil, nil, ErrConfiguracao
	}
	b, err := c.cofre.Open(nil, nil, conteudo, contextoA1(a))
	if err != nil {
		return nil, nil, ErrConfiguracao
	}
	defer clear(b)
	var p pacoteA1
	if json.Unmarshal(b, &p) != nil || len(p.Cadeia) == 0 || !p.Dados.cadastro(a).valido() {
		return nil, nil, ErrConfiguracao
	}
	k, err := x509.ParsePKCS1PrivateKey(p.Privada)
	clear(p.Privada)
	if err != nil {
		return nil, nil, ErrConfiguracao
	}
	cert, err := x509.ParseCertificate(p.Cadeia[0])
	if err != nil || !k.PublicKey.Equal(cert.PublicKey) || !titular(cert, p.Dados.Documento) {
		return nil, nil, ErrConfiguracao
	}
	par := tls.Certificate{Certificate: p.Cadeia, PrivateKey: k, Leaf: cert}
	origem := origemHomologacao
	cfg := p.Dados.cadastro(a)
	if p.Producao {
		if !c.ProducaoPainel(a) {
			return nil, nil, ErrConfiguracao
		}
		cfg.Ambiente = producao
		origem = origemProducao
	}
	if c.origemEnsaio != "" {
		origem = c.origemEnsaio
	}
	httpCliente := transporte(par)
	httpCliente.Transport.(*http.Transport).DisableKeepAlives = true
	e := &emissor{cfg, par, httpCliente, origem}
	return &Cliente{emissores: map[int64]*emissor{a: e}}, &p.Dados, nil
}
