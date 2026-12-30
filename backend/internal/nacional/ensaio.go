//go:build treinopp_qa

package nacional

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"math/big"
	"os"
	"time"
)

// Credencial efêmera, exclusiva dos cenários de PostgreSQL em loopback.
func configurarEnsaio(c *Cliente, origem string) error {
	c.origemEnsaio = origem
	if os.Getenv("NFSE_QA_SEM_PERFIL") == "1" {
		return nil
	}
	chave, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return err
	}
	modelo := &x509.Certificate{SerialNumber: big.NewInt(1), NotBefore: time.Now().Add(-time.Minute), NotAfter: time.Now().Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature}
	der, err := x509.CreateCertificate(rand.Reader, modelo, modelo, &chave.PublicKey, chave)
	if err != nil {
		return err
	}
	par := tls.Certificate{Certificate: [][]byte{der}, PrivateKey: chave, Leaf: modelo}
	cfg := cadastro{Perfil: Perfil{AcademiaID: 1, Ambiente: homologacao, Serie: "900", PrimeiroNumero: 1, Documento: "00000000000191"}, Parametros: Parametros{Nome: "Prestador de ensaio", Municipio: "3550308", CEP: "01001000", Logradouro: "Rua de teste", Numero: "1", Bairro: "Centro", Simples: "3", Especial: "0", Servico: "060401", Layout: "NT009"}}
	c.ensaio = &emissor{cfg, par, transporte(par), origem}
	return nil
}
