package nacional

import (
	"bytes"
	"compress/gzip"
	"encoding/base64"
	"strings"
	"testing"
)

func TestDocumentoAutorizadoVinculadoANota(t *testing.T) {
	chave := strings.Repeat("1", 50)
	dps := "DPS" + strings.Repeat("2", 42)
	documento := `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS` + chave + `"><DPS><infDPS Id="` + dps + `"><tpAmb>2</tpAmb></infDPS></DPS></infNFSe></NFSe>`
	compactar := func(texto string) string {
		t.Helper()
		var b bytes.Buffer
		w := gzip.NewWriter(&b)
		if _, err := w.Write([]byte(texto)); err != nil {
			t.Fatal(err)
		}
		if err := w.Close(); err != nil {
			t.Fatal(err)
		}
		return base64.StdEncoding.EncodeToString(b.Bytes())
	}
	if string(documentoXML(compactar(documento), chave, dps, 2)) != documento {
		t.Fatal("documento válido não preservado")
	}
	for caso, xml := range map[string]string{
		"chave":           strings.Replace(documento, chave, strings.Repeat("0", 50), 1),
		"ambiente":        strings.Replace(documento, ">2<", ">1<", 1),
		"declaração":      strings.Replace(documento, dps, "DPS"+strings.Repeat("0", 42), 1),
		"outro documento": documento + documento,
		"apenas DPS":      `<DPS xmlns="http://www.sped.fazenda.gov.br/nfse"/>`,
		"tamanho":         documento + strings.Repeat(" ", 2<<20),
	} {
		if documentoXML(compactar(xml), chave, dps, 2) != nil {
			t.Errorf("aceitou documento inválido para %s", caso)
		}
	}
}
