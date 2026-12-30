//go:build treinopp_qa

// Certificado efêmero para ensaio em loopback. Não usa nem grava arquivos.
package main

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"math/big"
	"os"
	"time"

	"software.sslmate.com/src/go-pkcs12"
)

func main() {
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		panic(err)
	}
	modelo := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "Ensaio:00000000000191"}, NotBefore: time.Now().Add(-time.Minute), NotAfter: time.Now().Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature}
	der, err := x509.CreateCertificate(rand.Reader, modelo, modelo, &k.PublicKey, k)
	if err != nil {
		panic(err)
	}
	cert, err := x509.ParseCertificate(der)
	if err != nil {
		panic(err)
	}
	senha := rand.Text()
	pfx, err := pkcs12.Modern.Encode(k, cert, nil, senha)
	if err != nil {
		panic(err)
	}
	if err = json.NewEncoder(os.Stdout).Encode(map[string]any{"arquivo": pfx, "senha": senha}); err != nil {
		panic(err)
	}
}
