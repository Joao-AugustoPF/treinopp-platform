package nacional

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strings"
)

var (
	chaveValida = regexp.MustCompile(`^[0-9]{9}[0-9A-Z]{14}[0-9]{27}$`)
	idValido    = regexp.MustCompile(`^DPS[0-9]{8}[A-Z0-9]{14}[0-9]{20}$`)
)

type Resultado struct {
	Chave string
	XML   []byte
}

type envio struct {
	Dados     string `json:"dpsXmlGZipB64"`
	Ambiente  int    `json:"tipoAmbiente"`
	Aplicacao string `json:"versaoAplicativo"`
}

type retorno struct {
	XML      string            `json:"nfseXmlGZipB64"`
	Ambiente int               `json:"tipoAmbiente"`
	Chave    string            `json:"chaveAcesso"`
	ID       string            `json:"idDps"`
	Erros    []json.RawMessage `json:"erros"`
}

func (c *Cliente) Emitir(ctx context.Context, academia int64, d DPS) (Resultado, error) {
	if len(d.XML) == 0 || len(d.XML) > 1<<20 {
		return Resultado{}, ErrDados
	}
	return c.enviar(ctx, academia, d.ID, d.XML)
}

func (c *Cliente) Consultar(ctx context.Context, academia int64, id string) (Resultado, error) {
	return c.enviar(ctx, academia, id, nil)
}

func comprimir(xml []byte) (string, error) {
	var b bytes.Buffer
	w := gzip.NewWriter(&b)
	if _, err := w.Write(xml); err != nil {
		return "", err
	}
	if err := w.Close(); err != nil {
		return "", err
	}
	return base64.StdEncoding.EncodeToString(b.Bytes()), nil
}

func (c *Cliente) enviar(ctx context.Context, academia int64, id string, xml []byte) (Resultado, error) {
	if _, ok := c.Perfil(academia); !ok {
		return Resultado{}, ErrConfiguracao
	}
	e := c.emissor(academia)
	// Não usar o certificado de outro prestador depois de uma reconfiguração.
	if !idValido.MatchString(id) || !strings.HasPrefix(id, strings.TrimSuffix(idDPS(e.cadastro, 0), strings.Repeat("0", 15))) {
		return Resultado{}, ErrDados
	}
	ambiente := 2
	if e.Ambiente == producao {
		ambiente = 1
	}
	metodo, destino := http.MethodGet, e.origem+"/dps/"+id
	var body io.Reader
	if xml != nil {
		dados, err := comprimir(xml)
		if err != nil {
			return Resultado{}, ErrDados
		}
		b, err := json.Marshal(envio{dados, ambiente, "TreinOPP"})
		if err != nil {
			return Resultado{}, ErrDados
		}
		metodo, destino = http.MethodPost, e.origem+"/nfse"
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, metodo, destino, body)
	if err != nil {
		return Resultado{}, ErrConfiguracao
	}
	req.Header.Set("Accept", "application/json")
	if xml != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := e.cliente.Do(req)
	if err != nil {
		return Resultado{}, ErrPendente
	}
	defer resp.Body.Close()
	if resp.StatusCode == 404 && xml == nil {
		return Resultado{}, ErrNaoEncontrada
	}
	if resp.StatusCode == 401 || resp.StatusCode == 403 {
		return Resultado{}, ErrConfiguracao
	}
	dados, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	var r retorno
	if err != nil || len(dados) >= 2<<20 || json.Unmarshal(dados, &r) != nil {
		return Resultado{}, ErrPendente
	}
	if (r.Ambiente != 0 && r.Ambiente != ambiente) || (r.ID != "" && r.ID != id) {
		return Resultado{}, ErrPendente
	}
	if len(r.Erros) > 0 && (resp.StatusCode == 400 || resp.StatusCode == 422) {
		// Uma DPS duplicada também é devolvida como erro de validação.
		// Uma consulta autoritativa distingue a duplicata de uma rejeição.
		if xml != nil {
			existente, err := c.Consultar(ctx, academia, id)
			if err == nil {
				return existente, nil
			}
			if errors.Is(err, ErrNaoEncontrada) {
				return Resultado{}, ErrRejeitada
			}
		}
		return Resultado{}, ErrPendente
	}
	if resp.StatusCode/100 != 2 || !chaveValida.MatchString(r.Chave) || len(r.Erros) != 0 {
		return Resultado{}, ErrPendente
	}
	return Resultado{Chave: r.Chave, XML: documentoXML(r.XML, r.Chave, id, ambiente)}, nil
}
