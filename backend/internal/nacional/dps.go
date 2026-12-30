package nacional

import (
	"crypto/rsa"
	"fmt"
	"strconv"
	"time"

	"github.com/beevik/etree"
	dsig "github.com/russellhaering/goxmldsig"
)

// Dados refletem uma mensalidade paga. O número é reservado no PostgreSQL
// antes de qualquer chamada e a data de emissão permanece a mesma na retomada.
type Dados struct {
	Numero               int64
	Emissao              time.Time
	Competencia          string
	ValorCentavos        int64
	Nome, CPF, Descricao string
}

type DPS struct {
	ID  string
	XML []byte
}

func valor(centavos int64) string {
	return fmt.Sprintf("%d.%02d", centavos/100, centavos%100)
}

func idDPS(p cadastro, numero int64) string {
	tipo := "2"
	if len(p.Documento) == 11 {
		tipo = "1"
	}
	return fmt.Sprintf("DPS%s%s%014s%05s%015d", p.Municipio, tipo, p.Documento, p.Serie, numero)
}

func campo(p *etree.Element, tag, v string) {
	if v != "" {
		p.CreateElement(tag).SetText(v)
	}
}

func participante(p *etree.Element, doc, nome, im string) {
	if len(doc) == 11 {
		campo(p, "CPF", doc)
	} else {
		campo(p, "CNPJ", doc)
	}
	campo(p, "IM", im)
	campo(p, "xNome", nome)
}

func (p cadastro) prestador(inf *etree.Element) {
	prest := inf.CreateElement("prest")
	participante(prest, p.Documento, p.Nome, p.Inscricao)
	end := prest.CreateElement("end")
	nac := end.CreateElement("endNac")
	campo(nac, "cMun", p.Municipio)
	campo(nac, "CEP", p.CEP)
	campo(end, "xLgr", p.Logradouro)
	campo(end, "nro", p.Numero)
	campo(end, "xBairro", p.Bairro)
	reg := prest.CreateElement("regTrib")
	campo(reg, "opSimpNac", p.Simples)
	campo(reg, "regEspTrib", p.Especial)
}

func (p cadastro) servico(inf *etree.Element, d Dados) {
	serv := inf.CreateElement("serv")
	campo(serv.CreateElement("locPrest"), "cLocPrestacao", p.Municipio)
	cod := serv.CreateElement("cServ")
	campo(cod, "cTribNac", p.Servico)
	campo(cod, "cTribMun", p.Municipal)
	campo(cod, "cNBS", p.NBS)
	campo(cod, "xDescServ", d.Descricao)
	valores := inf.CreateElement("valores")
	campo(valores.CreateElement("vServPrest"), "vServ", valor(d.ValorCentavos))
	trib := valores.CreateElement("trib")
	mun := trib.CreateElement("tribMun")
	campo(mun, "tribISSQN", "1")
	ret := "1"
	if p.Retido {
		ret = "2"
	}
	campo(mun, "tpRetISSQN", ret)
	if p.Aliquota > 0 && (p.Simples == "1" || p.Retido) {
		campo(mun, "pAliq", valor(int64(p.Aliquota)))
	}
	campo(trib.CreateElement("totTrib"), "indTotTrib", "0")
	if t := p.IBS; t != nil {
		grupo := inf.CreateElement("IBSCBS")
		if p.Layout != "NT009" {
			campo(grupo, "finNFSe", "0")
		}
		campo(grupo, "indFinal", t.Consumidor)
		campo(grupo, "cIndOp", t.Operacao)
		campo(grupo, "indDest", t.Destino)
		dados := grupo.CreateElement("valores").CreateElement("trib")
		if p.Layout != "NT009" {
			dados = dados.CreateElement("gIBSCBS")
		}
		campo(dados, "CST", t.CST)
		campo(dados, "cClassTrib", t.Classe)
	}
}

func (c *Cliente) Preparar(academia int64, d Dados) (DPS, error) {
	p, ok := c.Perfil(academia)
	if !ok {
		return DPS{}, ErrConfiguracao
	}
	competencia, err := time.Parse("2006-01-02", d.Competencia)
	if err != nil || competencia.Year() < 1 || d.Emissao.IsZero() || d.Numero < p.PrimeiroNumero || d.Numero > 999999999999999 || !digitos(d.CPF, 11) || !texto(d.Nome, 150) || !texto(d.Descricao, 2000) || d.ValorCentavos < 1 || d.ValorCentavos > 9007199254740991 {
		return DPS{}, ErrDados
	}
	e := c.emissor(academia)
	id := idDPS(e.cadastro, d.Numero)
	doc := etree.NewDocument()
	doc.CreateProcInst("xml", `version="1.0" encoding="UTF-8"`)
	root := doc.CreateElement("DPS")
	root.CreateAttr("xmlns", "http://www.sped.fazenda.gov.br/nfse")
	root.CreateAttr("versao", "1.01")
	inf := root.CreateElement("infDPS")
	inf.CreateAttr("Id", id)
	ambiente := "2"
	if e.Ambiente == producao {
		ambiente = "1"
	}
	campo(inf, "tpAmb", ambiente)
	campo(inf, "dhEmi", d.Emissao.Format(time.RFC3339))
	campo(inf, "verAplic", "TreinOPP")
	campo(inf, "serie", e.Serie)
	campo(inf, "nDPS", strconv.FormatInt(d.Numero, 10))
	campo(inf, "dCompet", d.Competencia)
	campo(inf, "tpEmit", "1")
	if e.Layout == "NT009" {
		campo(inf, "finNFSe", "0")
	}
	campo(inf, "cLocEmi", e.Municipio)
	e.prestador(inf)
	participante(inf.CreateElement("toma"), d.CPF, d.Nome, "")
	e.servico(inf, d)
	// A assinatura envelopada referencia apenas infDPS e fica depois desse
	// elemento, como no emissor do Flicapp.
	key, ok := e.certificado.PrivateKey.(*rsa.PrivateKey)
	if !ok {
		return DPS{}, ErrConfiguracao
	}
	sign, err := dsig.NewSigningContext(key, e.certificado.Certificate[:1])
	if err != nil {
		return DPS{}, ErrConfiguracao
	}
	sign.Canonicalizer = dsig.MakeC14N10RecCanonicalizer()
	sign.IdAttribute = "Id"
	sign.Prefix = ""
	sig, err := sign.ConstructSignature(inf, true)
	if err != nil {
		return DPS{}, ErrConfiguracao
	}
	root.AddChild(sig)
	xml, err := doc.WriteToBytes()
	if err != nil {
		return DPS{}, ErrDados
	}
	return DPS{id, xml}, nil
}
