package ia

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

func novoCofre(valor string) (cipher.AEAD, error) {
	if valor == "" {
		return nil, nil
	}
	b, err := base64.StdEncoding.DecodeString(valor)
	if err != nil || len(b) != 32 {
		return nil, errors.New("IA_CHAVE inválida")
	}
	defer clear(b)
	bloco, err := aes.NewCipher(b)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCMWithRandomNonce(bloco)
}

type credencial struct {
	Modelo string `json:"modelo"`
	Chave  string `json:"chave"`
}
type conexao struct {
	Provedor string `json:"provedor"`
	Origem   string `json:"origem"`
	Modelo   string `json:"modelo"`
}
type fonte interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

func contextoCredencial(id int64, nome string) []byte {
	return []byte(fmt.Sprintf("treinopp:ia:v1:%d:%s", id, nome))
}

// A chave de um espaço nunca é colocada no mapa compartilhado do processo.
// Sem a chave mestra correta, a geração não recorre à conta de outro pagador.
func (s *Servico) local(ctx context.Context, q fonte, id int64) (*Servico, []conexao, error) {
	local := *s
	local.provedores = map[string]provedor{}
	rows, err := q.QueryContext(ctx, "SELECT provedor,pacote FROM ia_credenciais WHERE academia_id=$1", id)
	if err != nil {
		return nil, nil, ErrInterno
	}
	defer rows.Close()
	pacotes := map[string][]byte{}
	for rows.Next() {
		var nome string
		var b []byte
		if rows.Scan(&nome, &b) != nil {
			return nil, nil, ErrInterno
		}
		pacotes[nome] = b
	}
	if rows.Err() != nil {
		return nil, nil, ErrInterno
	}
	var lista []conexao
	for _, nome := range []string{"openai", "anthropic"} {
		p := s.provedores[nome]
		origem := "ausente"
		if p.disponivel() {
			origem = "servidor"
		}
		if b, ok := pacotes[nome]; ok {
			p.chave, p.modelo, origem = "", "", "bloqueada"
			if s.cofre != nil {
				raw, err := s.cofre.Open(nil, nil, b, contextoCredencial(id, nome))
				var c credencial
				if err == nil && json.Unmarshal(raw, &c) == nil {
					p.chave, p.modelo, origem = c.Chave, c.Modelo, "academia"
				}
				clear(raw)
			}
		}
		local.provedores[nome] = p
		lista = append(lista, conexao{nome, origem, p.modelo})
	}
	return &local, lista, nil
}

type opcoes struct {
	Chat       bool   `json:"chat"`
	AoAbrir    bool   `json:"aoAbrir"`
	Tom        string `json:"tom"`
	Instrucoes string `json:"instrucoes"`
}
type assistente struct {
	configuracaoView
	opcoes
	Conexoes []conexao `json:"conexoes"`
	Cofre    bool      `json:"cofre"`
}
type entradaAssistente struct {
	Provedor   string      `json:"provedor"`
	Respostas  *bool       `json:"respostasHabilitadas"`
	Treinos    *bool       `json:"treinosHabilitados"`
	Chat       *bool       `json:"chat"`
	AoAbrir    *bool       `json:"aoAbrir"`
	Tom        string      `json:"tom"`
	Instrucoes *string     `json:"instrucoes"`
	Credencial *credencial `json:"credencial"`
	Remover    bool        `json:"removerCredencial"`
}

var modeloValido = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$`)
var chaveValida = regexp.MustCompile(`^[!-~]{12,1000}$`)

func (s *Servico) gravar(ctx context.Context, db *sql.DB, id int64, b entradaAssistente) error {
	p, ok := s.provedores[b.Provedor]
	if !ok || b.Respostas == nil || b.Treinos == nil || b.Chat == nil || b.AoAbrir == nil || b.Instrucoes == nil ||
		(*b.AoAbrir && !*b.Respostas) || (b.Tom != "acolhedor" && b.Tom != "formal" && b.Tom != "direto") ||
		utf8.RuneCountInString(*b.Instrucoes) > 1200 || restrito(*b.Instrucoes) || (b.Credencial != nil && b.Remover) {
		return ErrEntrada
	}
	var pacote []byte
	if c := b.Credencial; c != nil {
		if s.cofre == nil {
			return ErrIndisponivel
		}
		if strings.HasPrefix(strings.ToLower(c.Modelo), "sk-") || !modeloValido.MatchString(c.Modelo) || !chaveValida.MatchString(c.Chave) || strings.Contains(c.Modelo, c.Chave) || strings.Contains(*b.Instrucoes, c.Chave) {
			return ErrEntrada
		}
		raw, err := json.Marshal(c)
		if err != nil {
			return ErrEntrada
		}
		pacote = s.cofre.Seal(nil, nil, raw, contextoCredencial(id, b.Provedor))
		clear(raw)
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return ErrInterno
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(ctx, `INSERT INTO ia_configuracoes (academia_id,provedor,respostas,treinos,chat,ao_abrir,tom,instrucoes)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (academia_id) DO UPDATE SET
 provedor=excluded.provedor,respostas=excluded.respostas,treinos=excluded.treinos,chat=excluded.chat,
 ao_abrir=excluded.ao_abrir,tom=excluded.tom,instrucoes=excluded.instrucoes`,
		id, b.Provedor, *b.Respostas, *b.Treinos, *b.Chat, *b.AoAbrir, b.Tom, strings.TrimSpace(*b.Instrucoes))
	if err != nil {
		return ErrInterno
	}
	if b.Remover {
		if *b.Respostas || *b.Treinos || *b.Chat {
			return ErrEntrada
		}
		_, err = tx.ExecContext(ctx, "DELETE FROM ia_credenciais WHERE academia_id=$1 AND provedor=$2", id, b.Provedor)
	} else if pacote != nil {
		_, err = tx.ExecContext(ctx, `INSERT INTO ia_credenciais(academia_id,provedor,pacote) VALUES ($1,$2,$3)
 ON CONFLICT(academia_id,provedor) DO UPDATE SET pacote=excluded.pacote`, id, b.Provedor, pacote)
	} else if *b.Respostas || *b.Treinos || *b.Chat {
		local, _, err := s.local(ctx, tx, id)
		if err != nil {
			return err
		}
		p = local.provedores[b.Provedor]
		if !p.disponivel() {
			return ErrIndisponivel
		}
	}
	if err != nil || tx.Commit() != nil {
		return ErrInterno
	}
	return nil
}

func (s *Servico) registrarAssistente(mux *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}/ia"
	exibir := func(w http.ResponseWriter, r *http.Request) {
		id, _, ok := acessoEquipe(w, r, db, r.Method == http.MethodPut)
		if !ok {
			return
		}
		ctx := r.Context()
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodPut {
			var b entradaAssistente
			if !web.Decode(w, r, &b) {
				return
			}
			if err := s.gravar(ctx, db, id, b); err != nil {
				ErroHTTP(w, err)
				return
			}
		}
		local, conexoes, err := s.local(ctx, db, id)
		if err != nil {
			ErroHTTP(w, err)
			return
		}
		cfg, uso, err := consultar(ctx, db, id)
		if err != nil {
			ErroHTTP(w, err)
			return
		}
		a := assistente{configuracaoView: local.view(id, cfg, uso), Conexoes: conexoes, Cofre: s.cofre != nil, opcoes: opcoes{Tom: "acolhedor"}}
		err = db.QueryRowContext(ctx, "SELECT chat,ao_abrir AND respostas,tom,instrucoes FROM ia_configuracoes WHERE academia_id=$1", id).Scan(&a.Chat, &a.AoAbrir, &a.Tom, &a.Instrucoes)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			ErroHTTP(w, ErrInterno)
			return
		}
		web.JSON(w, 200, a)
	}
	mux.HandleFunc("GET "+base+"/assistente", exibir)
	mux.HandleFunc("PUT "+base+"/assistente", exibir)
	mux.HandleFunc("POST "+base+"/chat", s.chat(db))
	mux.HandleFunc("GET "+base+"/prioridades", prioridadesHoje(db))
	mux.HandleFunc("POST "+base+"/fontes", previaFontes(db))
}
