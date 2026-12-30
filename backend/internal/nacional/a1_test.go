package nacional

import (
	"bytes"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"math/big"
	"testing"
	"time"

	"software.sslmate.com/src/go-pkcs12"
)

func criarA1(t *testing.T, validade time.Time) (*Cliente, DadosA1, []byte, string) {
	t.Helper()
	chave := make([]byte, 32)
	rand.Read(chave)
	cofre, err := abrirCofre(base64.StdEncoding.EncodeToString(chave))
	if err != nil {
		t.Fatal(err)
	}
	c := &Cliente{cofre: cofre, raizes: x509.NewCertPool()}
	ca, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	emissor := &x509.Certificate{Subject: pkix.Name{CommonName: "Raiz de ensaio"}, SerialNumber: big.NewInt(11), IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	raiz, err := x509.CreateCertificate(rand.Reader, emissor, emissor, &ca.PublicKey, ca)
	if err != nil {
		t.Fatal(err)
	}
	emissor, err = x509.ParseCertificate(raiz)
	if err != nil {
		t.Fatal(err)
	}
	c.raizes.AddCert(emissor)
	priv, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	dados := DadosA1{Documento: "00000000000191", Serie: "003", PrimeiroNumero: 9, Parametros: Parametros{Nome: "Espaço de ensaio", Municipio: "3550308", CEP: "01001000", Logradouro: "Rua de teste", Numero: "12", Bairro: "Centro", Simples: "3", Especial: "0", Servico: "060401", Layout: "NT009"}}
	leaf := &x509.Certificate{Subject: pkix.Name{CommonName: "Ensaio:" + dados.Documento}, SerialNumber: big.NewInt(12), KeyUsage: x509.KeyUsageDigitalSignature, NotBefore: time.Now().Add(-time.Hour), NotAfter: validade}
	der, err := x509.CreateCertificate(rand.Reader, leaf, emissor, &priv.PublicKey, ca)
	if err != nil {
		t.Fatal(err)
	}
	leaf, err = x509.ParseCertificate(der)
	if err != nil {
		t.Fatal(err)
	}
	senha := rand.Text()
	pfx, err := pkcs12.Modern.Encode(priv, leaf, []*x509.Certificate{emissor}, senha)
	if err != nil {
		t.Fatal(err)
	}
	return c, dados, pfx, senha
}

func TestA1VinculadoAoEspaco(t *testing.T) {
	c, d, pfx, senha := criarA1(t, time.Now().Add(time.Hour))
	protegido, err := c.Proteger(21, d, pfx, senha)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(protegido, []byte(senha)) || bytes.Contains(protegido, []byte(d.Nome)) {
		t.Fatal("material desprotegido")
	}
	if _, _, err = c.Abrir(22, protegido); err != ErrConfiguracao {
		t.Fatal("conseguiu trocar o espaço")
	}
	atual, perfil, err := c.Abrir(21, protegido)
	if err != nil || perfil.Serie != "003" || atual.emissor(21).origem != origemHomologacao {
		t.Fatal("perfil não recuperado")
	}
	if p, ok := atual.Perfil(21); !ok || p.Ambiente != "homologacao" {
		t.Fatal("ambiente inesperado")
	}
	if _, ok := atual.Perfil(22); ok {
		t.Fatal("perfil em outro espaço")
	}
	c.producaoPainel = map[int64]bool{21: true}
	antigo, _, err := c.Abrir(21, protegido)
	if err != nil || antigo.emissor(21).Ambiente != homologacao {
		t.Fatal("mudou o ambiente de uma importação antiga")
	}
	novo, err := c.Proteger(21, d, pfx, senha)
	if err != nil {
		t.Fatal(err)
	}
	prod, _, err := c.Abrir(21, novo)
	if err != nil || prod.emissor(21).origem != origemProducao || prod.emissor(21).Ambiente != producao {
		t.Fatal("destino de produção")
	}
	c.producaoPainel = nil
	if _, _, err = c.Abrir(21, novo); err != ErrConfiguracao {
		t.Fatal("produção revogada")
	}
	if _, err = atual.Proteger(21, d, pfx, senha); err != ErrConfiguracao {
		t.Fatal("sobrescrita de perfil fixo")
	}
	protegido[len(protegido)-1] ^= 1
	if _, _, err = c.Abrir(21, protegido); err != ErrConfiguracao {
		t.Fatal("dados corrompidos foram aceitos")
	}
	c.raizes = x509.NewCertPool()
	if _, err = c.Proteger(21, d, pfx, senha); err != ErrCadeia {
		t.Fatal("aceitou raiz fornecida no arquivo")
	}
	if _, err = c.Proteger(21, d, pfx, "errada"); err != ErrArquivo {
		t.Fatal("aceitou senha errada")
	}
	if _, err = c.Proteger(21, d, make([]byte, limiteA1+1), senha); err != ErrArquivo {
		t.Fatal("aceitou arquivo grande")
	}
	d.Documento = "00000000000000"
	if _, err = c.Proteger(21, d, pfx, senha); err != ErrTitular {
		t.Fatal("titular diferente foi aceito")
	}
}

func TestA1VencidoECofreAusente(t *testing.T) {
	c, d, pfx, senha := criarA1(t, time.Now().Add(-time.Minute))
	if _, err := c.Proteger(1, d, pfx, senha); err != ErrValidade {
		t.Fatal("certificado vencido")
	}
	c.cofre = nil
	if _, err := c.Proteger(1, d, pfx, senha); err != ErrConfiguracao {
		t.Fatal("importação sem cofre")
	}
	if _, err := abrirCofre("invalida"); err == nil {
		t.Fatal("chave inválida")
	}
}
