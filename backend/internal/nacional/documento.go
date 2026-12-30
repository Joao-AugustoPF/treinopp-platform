package nacional

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/base64"
	"encoding/json"
	"encoding/xml"
	"io"
	"net/http"
)

// O documento autorizado é diferente da DPS enviada. Nunca entregar um XML
// recebido para outra chave ou para uma declaração de outro prestador.
func documentoXML(codificado, chave, id string, ambiente int) []byte {
	if codificado == "" || !chaveValida.MatchString(chave) || !idValido.MatchString(id) {
		return nil
	}
	zip, err := base64.StdEncoding.DecodeString(codificado)
	if err != nil {
		return nil
	}
	leitor, err := gzip.NewReader(bytes.NewReader(zip))
	if err != nil {
		return nil
	}
	defer leitor.Close()
	const limite = 2 << 20
	b, err := io.ReadAll(io.LimitReader(leitor, limite+1))
	if err != nil || len(b) > limite {
		return nil
	}
	var doc struct {
		XMLName xml.Name `xml:"http://www.sped.fazenda.gov.br/nfse NFSe"`
		Info    []struct {
			ID  string `xml:"Id,attr"`
			DPS []struct {
				ID       string `xml:"Id,attr"`
				Ambiente int    `xml:"tpAmb"`
			} `xml:"DPS>infDPS"`
		} `xml:"infNFSe"`
	}
	dec := xml.NewDecoder(bytes.NewReader(b))
	if dec.Decode(&doc) != nil || len(doc.Info) != 1 || doc.Info[0].ID != "NFS"+chave || len(doc.Info[0].DPS) != 1 {
		return nil
	}
	d := doc.Info[0].DPS[0]
	if d.ID != id || d.Ambiente != ambiente || dec.Decode(new(any)) != io.EOF {
		return nil
	}
	return b
}

func (c *Cliente) Documento(ctx context.Context, a int64, id, chave string) ([]byte, error) {
	perfil, ok := c.Perfil(a)
	if !ok || !idValido.MatchString(id) || !chaveValida.MatchString(chave) {
		return nil, ErrConfiguracao
	}
	emissor := c.emissor(a)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, emissor.origem+"/nfse/"+chave, nil)
	if err != nil {
		return nil, ErrConfiguracao
	}
	req.Header.Set("Accept", "application/json")
	resp, err := emissor.cliente.Do(req)
	if err != nil {
		return nil, ErrPendente
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, ErrPendente
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	var r retorno
	ambiente := 2
	if perfil.Ambiente == producao {
		ambiente = 1
	}
	if err != nil || len(b) >= 4<<20 || json.Unmarshal(b, &r) != nil || len(r.Erros) > 0 ||
		(r.Chave != "" && r.Chave != chave) || (r.Ambiente != 0 && r.Ambiente != ambiente) || (r.ID != "" && r.ID != id) {
		return nil, ErrPendente
	}
	conteudo := documentoXML(r.XML, chave, id, ambiente)
	if conteudo == nil {
		return nil, ErrPendente
	}
	return conteudo, nil
}
