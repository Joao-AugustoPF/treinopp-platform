package nacional

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"io"
	"math/big"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/beevik/etree"
	dsig "github.com/russellhaering/goxmldsig"
)

func clienteTeste(t *testing.T) (*Cliente, Dados) {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().Truncate(time.Second)
	modelo := &x509.Certificate{SerialNumber: big.NewInt(97), NotBefore: now.Add(-time.Hour), NotAfter: now.Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature}
	der, err := x509.CreateCertificate(rand.Reader, modelo, modelo, &k.PublicKey, k)
	if err != nil {
		t.Fatal(err)
	}
	leaf, err := x509.ParseCertificate(der)
	if err != nil {
		t.Fatal(err)
	}
	par := tls.Certificate{Certificate: [][]byte{der}, PrivateKey: k, Leaf: leaf}
	cfg := cadastro{Perfil: Perfil{AcademiaID: 7, Ambiente: homologacao, Serie: "21", PrimeiroNumero: 6, Documento: "12345678901"}, Parametros: Parametros{Nome: "Prestador & equipe", Municipio: "3550308", CEP: "01001000", Logradouro: "Rua de teste", Numero: "42", Bairro: "Centro", Simples: "3", Especial: "0", Servico: "060401", Layout: "NT009"}}
	if !cfg.valido() {
		t.Fatal("perfil de teste inválido")
	}
	e := &emissor{cfg, par, transporte(par), ""}
	c := &Cliente{emissores: map[int64]*emissor{7: e}}
	t.Cleanup(e.cliente.CloseIdleConnections)
	return c, Dados{Numero: 8, Emissao: now, Competencia: now.Format("2006-01-02"), ValorCentavos: 10909, CPF: "12345678901", Nome: "Tomador & Cia", Descricao: "Treino <turma>"}
}

func TestDPSAssinada(t *testing.T) {
	c, d := clienteTeste(t)
	if _, ok := c.Perfil(8); ok {
		t.Fatal("atendeu outro espaço")
	}
	if _, err := c.Preparar(8, d); err != ErrConfiguracao {
		t.Fatal(err)
	}
	a, err := c.Preparar(7, d)
	if err != nil {
		t.Fatal(err)
	}
	b, err := c.Preparar(7, d)
	if err != nil || !bytes.Equal(a.XML, b.XML) {
		t.Fatal("reenvio divergente")
	}
	if a.ID != "DPS355030810001234567890100021000000000000008" {
		t.Fatalf("id %s", a.ID)
	}
	doc := etree.NewDocument()
	if err := doc.ReadFromBytes(a.XML); err != nil {
		t.Fatal(err)
	}
	root := doc.Root()
	inf, sig := root.SelectElement("infDPS"), root.SelectElement("Signature")
	if inf == nil || sig == nil || sig.NamespaceURI() != dsig.Namespace || len(root.ChildElements()) != 2 {
		t.Fatal("estrutura inválida")
	}
	if inf.SelectElement("tpAmb").Text() != "2" || inf.FindElement("valores/vServPrest/vServ").Text() != "109.09" || inf.FindElement("serv/cServ/xDescServ").Text() != d.Descricao {
		t.Fatal("conteúdo incorreto")
	}
	if sig.FindElement("SignedInfo/Reference").SelectAttrValue("URI", "") != "#"+a.ID {
		t.Fatal("referência incorreta")
	}
	// A validação envelopada opera sobre o nó referenciado com os namespaces herdados.
	assinado := inf.Copy()
	assinado.CreateAttr("xmlns", root.NamespaceURI())
	assinado.AddChild(sig.Copy())
	validar := dsig.NewDefaultValidationContext(&dsig.MemoryX509CertificateStore{Roots: []*x509.Certificate{c.emissor(7).certificado.Leaf}})
	validar.IdAttribute = "Id"
	if _, err = validar.Validate(assinado); err != nil {
		t.Fatal(err)
	}
	assinado.FindElement("valores/vServPrest/vServ").SetText("10.01")
	if _, err = validar.Validate(assinado); err == nil {
		t.Fatal("alteração ignorada")
	}
	d.CPF = ""
	if _, err = c.Preparar(7, d); err != ErrDados {
		t.Fatal("aceitou tomador sem CPF")
	}
}

func TestEmissaoERecuperacaoComCertificado(t *testing.T) {
	c, d := clienteTeste(t)
	e := c.emissor(7)
	p, err := c.Preparar(7, d)
	if err != nil {
		t.Fatal(err)
	}
	chave := strings.Repeat("2", 50)
	var consultas atomic.Int32
	var emissoes atomic.Int32
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.TLS == nil || len(r.TLS.PeerCertificates) != 1 || !r.TLS.PeerCertificates[0].Equal(e.certificado.Leaf) {
			t.Error("sem certificado do emissor")
			w.WriteHeader(401)
			return
		}
		switch {
		case r.Method == "POST" && r.URL.Path == "/nfse":
			var req envio
			if json.NewDecoder(r.Body).Decode(&req) != nil || req.Ambiente != 2 {
				t.Error("corpo de emissão inválido")
				return
			}
			dado, err := base64.StdEncoding.DecodeString(req.Dados)
			if err != nil {
				t.Error(err)
				return
			}
			gz, err := gzip.NewReader(bytes.NewReader(dado))
			if err != nil {
				t.Error(err)
				return
			}
			xml, err := io.ReadAll(gz)
			gz.Close()
			if err != nil || !bytes.Equal(xml, p.XML) {
				t.Error("DPS alterada")
				return
			}
			n := emissoes.Add(1)
			if n == 1 {
				w.WriteHeader(503)
				return
			}
			if n == 2 {
				w.WriteHeader(400)
				io.WriteString(w, `{"erros":[{}]}`)
				return
			}
		case r.Method == "GET" && r.URL.Path == "/dps/"+p.ID:
			if consultas.Add(1) == 1 {
				w.WriteHeader(404)
				return
			}
		default:
			t.Error("destino incorreto")
			w.WriteHeader(404)
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"tipoAmbiente": 2, "idDps": p.ID, "chaveAcesso": chave})
	}))
	srv.TLS = &tls.Config{ClientAuth: tls.RequireAnyClientCert, MinVersion: tls.VersionTLS12}
	srv.StartTLS()
	defer srv.Close()
	pool := x509.NewCertPool()
	pool.AddCert(srv.Certificate())
	e.cliente.Transport.(*http.Transport).TLSClientConfig.RootCAs = pool
	e.origem = srv.URL
	ctx := context.Background()
	if _, err := c.Emitir(ctx, 7, p); err != ErrPendente {
		t.Fatalf("falha remota %v", err)
	}
	if _, err := c.Consultar(ctx, 7, p.ID); err != ErrNaoEncontrada {
		t.Fatal(err)
	}
	if _, err := c.Consultar(ctx, 7, strings.Replace(p.ID, "3550308", "1111111", 1)); err != ErrDados {
		t.Fatal("consultou outro emissor")
	}
	r, err := c.Emitir(ctx, 7, p)
	if err != nil || r.Chave != chave || consultas.Load() != 2 || emissoes.Load() != 2 {
		t.Fatalf("recuperação %v", err)
	}
}

func TestPerfisRestritos(t *testing.T) {
	t.Setenv("NFSE_QA_PORT", "")
	t.Setenv("NFSE_EMISSORES", "")
	c, err := Novo()
	if err != nil || c.emissor(1) != nil {
		t.Fatal("emissão sem configuração")
	}
	f := filepath.Join(t.TempDir(), "invalidos.json")
	if err := os.WriteFile(f, []byte(`[{"academiaId":1,"destino":"outro"}]`), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("NFSE_EMISSORES", f)
	if _, err := Novo(); err != ErrConfiguracao {
		t.Fatal("aceitou campos desconhecidos")
	}
}

func TestPerfilDoTomador(t *testing.T) {
	c, _ := clienteTeste(t)
	p := c.emissores[7].cadastro
	p.IBS = &tributos{Consumidor: "1", Operacao: "000001", Destino: "0", CST: "000", Classe: "000001"}
	if !p.valido() {
		t.Fatal("perfil direto recusado")
	}
	p.IBS.Destino = "1"
	if p.valido() {
		t.Fatal("destinatário distinto sem identificação")
	}
	p.IBS.Destino = "0"
	p.IBS.Consumidor = "2"
	if p.valido() {
		t.Fatal("indicador final incompatível")
	}
	p.IBS.Consumidor = "0"
	p.Simples = "2"
	if p.valido() {
		t.Fatal("perfil fiscal não atendido com esse grupo")
	}
}
