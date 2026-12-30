package cadastro

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"math"
	"strings"
	"time"
	_ "time/tzdata"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

const fusoPadrao = "America/Sao_Paulo"

type Endereco struct {
	Logradouro  string `json:"logradouro,omitempty"`
	Numero      string `json:"numero,omitempty"`
	Complemento string `json:"complemento,omitempty"`
	Bairro      string `json:"bairro,omitempty"`
	Cidade      string `json:"cidade,omitempty"`
	Estado      string `json:"estado,omitempty"`
	CEP         string `json:"cep,omitempty"`
}

type dadosAcademia struct {
	Nome      string    `json:"nome"`
	Fuso      string    `json:"fuso"`
	Telefone  string    `json:"telefone,omitempty"`
	Endereco  *Endereco `json:"endereco,omitempty"`
	Latitude  *float64  `json:"latitude,omitempty"`
	Longitude *float64  `json:"longitude,omitempty"`
}

type novaAcademia struct {
	dadosAcademia
	Tipo              string `json:"tipo,omitempty"`
	EmailProfissional string `json:"emailProfissional,omitempty"`
}

func validarNovaAcademia(d *novaAcademia) bool {
	if !validarAcademia(&d.dadosAcademia) {
		return false
	}
	if d.Tipo == "" {
		d.Tipo = "academia"
	}
	d.EmailProfissional = strings.ToLower(strings.TrimSpace(d.EmailProfissional))
	return (d.Tipo == "academia" && d.EmailProfissional == "") ||
		(d.Tipo == "personal" && len(d.EmailProfissional) <= 254 && web.ValidEmail(d.EmailProfissional))
}

type dadosAluno struct {
	Nome           string    `json:"nome"`
	Email          string    `json:"email"`
	Telefone       string    `json:"telefone"`
	DataNascimento string    `json:"dataNascimento"`
	CPF            string    `json:"cpf,omitempty"`
	Endereco       *Endereco `json:"endereco,omitempty"`
	TreinadorID    *int64    `json:"treinadorId,omitempty"`
	Status         string    `json:"status,omitempty"`
	MaxReservas    int       `json:"maxReservas"`
}

// A presença de fotoId distingue a remoção da preservação no PUT.
type entradaAluno struct {
	dadosAluno
	FotoID json.RawMessage `json:"fotoId"`
}

type alteracaoFoto struct {
	informada bool
	id        *int64
}

func (e entradaAluno) foto() (alteracaoFoto, bool) {
	if e.FotoID == nil {
		return alteracaoFoto{}, true
	}
	f := alteracaoFoto{informada: true}
	if err := json.Unmarshal(e.FotoID, &f.id); err != nil || (f.id != nil && *f.id <= 0) {
		return alteracaoFoto{}, false
	}
	return f, true
}

func textoValido(texto string, limite int) bool {
	return texto != "" && utf8.ValidString(texto) && utf8.RuneCountInString(texto) <= limite && !strings.ContainsRune(texto, '\x00')
}

func TextoOpcional(texto *string, limite int) bool {
	*texto = strings.TrimSpace(*texto)
	return *texto == "" || textoValido(*texto, limite)
}

func ValidarEndereco(e *Endereco) bool {
	if e == nil {
		return true
	}
	return TextoOpcional(&e.Logradouro, 160) && TextoOpcional(&e.Numero, 20) &&
		TextoOpcional(&e.Complemento, 120) && TextoOpcional(&e.Bairro, 100) &&
		TextoOpcional(&e.Cidade, 100) && TextoOpcional(&e.Estado, 2) &&
		TextoOpcional(&e.CEP, 10)
}

func ValidarCPF(cpf *string) bool {
	*cpf = strings.TrimSpace(*cpf)
	if *cpf == "" {
		return true
	}
	*cpf = strings.NewReplacer(".", "", "-", "").Replace(*cpf)
	if len(*cpf) != 11 {
		return false
	}
	for _, c := range *cpf {
		if c < '0' || c > '9' {
			return false
		}
	}
	return true
}

func EnderecoSQL(e *Endereco) any {
	if e == nil {
		return nil
	}
	b, _ := json.Marshal(e)
	return string(b)
}

func LerEndereco(b []byte) (*Endereco, error) {
	if b == nil {
		return nil, nil
	}
	var e Endereco
	err := json.Unmarshal(b, &e)
	return &e, err
}

func validarAcademia(d *dadosAcademia) bool {
	d.Nome = strings.TrimSpace(d.Nome)
	d.Fuso = strings.TrimSpace(d.Fuso)
	if d.Fuso == "" {
		d.Fuso = fusoPadrao
	}
	if !textoValido(d.Nome, 120) || d.Fuso == "Local" ||
		!TextoOpcional(&d.Telefone, 40) || !ValidarEndereco(d.Endereco) ||
		(d.Latitude != nil && (math.IsNaN(*d.Latitude) || math.Abs(*d.Latitude) > 90)) ||
		(d.Longitude != nil && (math.IsNaN(*d.Longitude) || math.Abs(*d.Longitude) > 180)) {
		return false
	}
	_, err := time.LoadLocation(d.Fuso)
	return err == nil
}

func validarAluno(d *dadosAluno, agora time.Time, fuso *time.Location) bool {
	d.Nome = strings.TrimSpace(d.Nome)
	d.Email = strings.ToLower(strings.TrimSpace(d.Email))
	d.Telefone = strings.TrimSpace(d.Telefone)
	d.DataNascimento = strings.TrimSpace(d.DataNascimento)
	if d.Status == "" {
		d.Status = "ativo"
	}
	if !textoValido(d.Nome, 120) || !textoValido(d.Telefone, 40) || len(d.Email) > 254 ||
		!web.ValidEmail(d.Email) || !ValidarCPF(&d.CPF) || !ValidarEndereco(d.Endereco) ||
		!StatusAlunoValido(d.Status) || d.MaxReservas < 0 || d.MaxReservas > 2147483647 ||
		(d.TreinadorID != nil && *d.TreinadorID <= 0) {
		return false
	}
	nascimento, err := time.Parse("2006-01-02", d.DataNascimento)
	return err == nil && nascimento.Year() >= 1 && nascimento.Format("2006-01-02") == d.DataNascimento &&
		d.DataNascimento <= agora.In(fuso).Format("2006-01-02")
}

func StatusAlunoValido(s string) bool {
	return s == "ativo" || s == "inativo" || s == "pendente" || s == "bloqueado"
}

func gerarToken() (string, []byte, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", nil, err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	return token, resumirToken(token), nil
}

func resumirToken(token string) []byte {
	resumo := sha256.Sum256([]byte(token))
	return resumo[:]
}

func tokenValido(token string) bool {
	b, err := base64.RawURLEncoding.DecodeString(token)
	return err == nil && len(b) == 32 && base64.RawURLEncoding.EncodeToString(b) == token
}
