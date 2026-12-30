package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type regraAutomacao struct {
	Ativa          bool   `json:"ativa"`
	Dias           int    `json:"dias"`
	Horario        string `json:"horario"`
	Texto          string `json:"texto"`
	TemplateNome   string `json:"templateNome"`
	TemplateIdioma string `json:"templateIdioma"`
}

type configuracaoAutomacao struct {
	Inatividade regraAutomacao `json:"inatividade"`
	Vencimento  regraAutomacao `json:"vencimento"`
	Atraso      regraAutomacao `json:"atraso"`
}

func padraoAutomacao() configuracaoAutomacao {
	return configuracaoAutomacao{
		Inatividade: regraAutomacao{Dias: 7, Horario: "09:00", Texto: "Olá, {nome}. Sentimos sua falta há {dias} dias."},
		Vencimento:  regraAutomacao{Dias: 3, Horario: "09:00", Texto: "Olá, {nome}. Sua mensalidade vence em {vencimento}."},
		Atraso:      regraAutomacao{Dias: 1, Horario: "09:00", Texto: "Olá, {nome}. Sua mensalidade de {vencimento} está em atraso."},
	}
}

var horarioAutomacao = regexp.MustCompile(`^(?:[01][0-9]|2[0-3]):[0-5][0-9]$`)

func textoAutomacaoValido(texto, motivo string) bool {
	if !textoValido(texto) || utf8.RuneCountInString(texto) > 3000 {
		return false
	}
	restante := strings.ReplaceAll(texto, "{nome}", "")
	if motivo == "inatividade" {
		restante = strings.ReplaceAll(restante, "{dias}", "")
	} else {
		restante = strings.ReplaceAll(restante, "{vencimento}", "")
	}
	return !strings.ContainsAny(restante, "{}")
}

func (r regraAutomacao) valida(motivo string) bool {
	minimo, maximo := 1, 365
	if motivo == "vencimento" {
		minimo, maximo = 0, 30
	}
	modeloValido := r.TemplateNome == "" && r.TemplateIdioma == "" ||
		templateNome.MatchString(r.TemplateNome) && templateIdioma.MatchString(r.TemplateIdioma)
	return r.Dias >= minimo && r.Dias <= maximo && horarioAutomacao.MatchString(r.Horario) &&
		textoAutomacaoValido(r.Texto, motivo) && modeloValido
}

func (c configuracaoAutomacao) valida() bool {
	return c.Inatividade.valida("inatividade") && c.Vencimento.valida("vencimento") && c.Atraso.valida("atraso")
}

// Os parâmetros Cloud têm ordem fixa. O texto Evolution aceita somente os
// marcadores documentados para cada motivo.
func (r regraAutomacao) mensagem(motivo, nome, vencimento string) (string, []string) {
	valor := vencimento
	if motivo == "inatividade" {
		valor = strconv.Itoa(r.Dias)
	}
	texto := strings.NewReplacer("{nome}", nome, "{dias}", valor, "{vencimento}", valor).Replace(r.Texto)
	return texto, []string{nome, valor}
}

func (s *Servico) RegistrarAutomacao(privado *http.ServeMux, db *sql.DB) {
	const base = "/v1/academias/{id}/whatsapp"
	privado.HandleFunc("GET "+base+"/automacao", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		c, err := lerConfiguracaoAutomacao(r.Context(), db, a)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, c)
	})
	privado.HandleFunc("PUT "+base+"/automacao", func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		var c configuracaoAutomacao
		if !web.Decode(w, r, &c) {
			return
		}
		if !c.valida() {
			responder(w, errDados)
			return
		}
		var oficial bool
		err := db.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM wa_canais
            WHERE academia_id=$1 AND ativo AND provedor='oficial')`, a).Scan(&oficial)
		if err != nil {
			responder(w, err)
			return
		}
		if oficial && !c.modelosAtivosValidos() {
			responder(w, errConflito)
			return
		}
		dados, err := json.Marshal(c)
		if err == nil {
			_, err = db.ExecContext(r.Context(), `INSERT INTO wa_automacoes(academia_id,configuracao,autor_id)
                VALUES ($1,$2::jsonb,$3) ON CONFLICT (academia_id) DO UPDATE SET
                configuracao=EXCLUDED.configuracao,autor_id=EXCLUDED.autor_id,
                versao=wa_automacoes.versao+1,atualizado_em=clock_timestamp()`, a, string(dados), u)
		}
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, c)
	})
	privado.HandleFunc("GET "+base+"/consentimento/{alunoId}", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		aluno, err := alunoAutomacaoID(r)
		if err != nil {
			responder(w, err)
			return
		}
		c, err := lerConsentimentoAutomacao(r.Context(), db, a, aluno)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, c)
	})
	privado.HandleFunc("PUT "+base+"/consentimento/{alunoId}", func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		aluno, err := alunoAutomacaoID(r)
		if err != nil {
			responder(w, err)
			return
		}
		var entrada entradaConsentimentoAutomacao
		if !web.Decode(w, r, &entrada) {
			return
		}
		c, err := gravarConsentimentoAutomacao(r.Context(), db, a, aluno, u, entrada)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, c)
	})
	privado.HandleFunc("GET "+base+"/automacao/envios", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		pagina, tamanho, ok := web.Pagination(w, r)
		if !ok {
			return
		}
		lista, err := listarEnviosAutomacao(r.Context(), db, a, pagina, tamanho)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, lista)
	})
	privado.HandleFunc("GET "+base+"/automacao/previa", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		var inatividade, vencimento, atraso int
		err := db.QueryRowContext(r.Context(), candidatosAutomacao+`
        SELECT count(*) FILTER(WHERE c.motivo='inatividade'),
               count(*) FILTER(WHERE c.motivo='vencimento'),count(*) FILTER(WHERE c.motivo='atraso')
        FROM candidatos c LEFT JOIN wa_automacao_envios e
        ON (e.academia_id,e.telefone,e.motivo,e.fato)=(c.academia_id,c.telefone,c.motivo,c.fato)
        WHERE e.id IS NULL OR (e.situacao='pendente' AND e.aluno_id=c.aluno_id
            AND e.canal_id=c.canal_id AND e.canal_geracao=c.canal_geracao AND e.versao=c.versao
            AND e.mensalidade_id IS NOT DISTINCT FROM c.mensalidade_id)`, agoraAutomacao(), a, int64(0)).Scan(&inatividade, &vencimento, &atraso)
		if err != nil {
			responder(w, err)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		web.JSON(w, 200, map[string]int{"inatividade": inatividade, "vencimento": vencimento, "atraso": atraso})
	})
	privado.HandleFunc("POST "+base+"/automacao/executar", func(w http.ResponseWriter, r *http.Request) {
		a, _, ok := acesso.Require(w, r, db, "admin")
		if !ok {
			return
		}
		if r.ContentLength != 0 {
			responder(w, errDados)
			return
		}
		if err := verificarModelosAutomacao(r.Context(), db, a); err != nil {
			responder(w, err)
			return
		}
		n, err := s.processarAutomacaoEm(r.Context(), db, 25, a, agoraAutomacao)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, map[string]int{"processados": n})
	})
}

func (c configuracaoAutomacao) modelosAtivosValidos() bool {
	for _, r := range []regraAutomacao{c.Inatividade, c.Vencimento, c.Atraso} {
		if r.Ativa && (!templateNome.MatchString(r.TemplateNome) || !templateIdioma.MatchString(r.TemplateIdioma)) {
			return false
		}
	}
	return true
}

func verificarModelosAutomacao(ctx context.Context, db *sql.DB, academia int64) error {
	c, err := lerConfiguracaoAutomacao(ctx, db, academia)
	if err != nil {
		return err
	}
	var oficial bool
	err = db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM wa_canais WHERE academia_id=$1 AND ativo AND provedor='oficial')`, academia).Scan(&oficial)
	if err != nil {
		return err
	}
	if oficial && !c.modelosAtivosValidos() {
		return errConflito
	}
	return nil
}

func alunoAutomacaoID(r *http.Request) (int64, error) {
	id, err := strconv.ParseInt(r.PathValue("alunoId"), 10, 64)
	if err != nil || id < 1 {
		return 0, errDados
	}
	return id, nil
}

func lerConfiguracaoAutomacao(ctx context.Context, db *sql.DB, academia int64) (configuracaoAutomacao, error) {
	var dados []byte
	err := db.QueryRowContext(ctx, `SELECT configuracao FROM wa_automacoes WHERE academia_id=$1`, academia).Scan(&dados)
	if errors.Is(err, sql.ErrNoRows) {
		return padraoAutomacao(), nil
	}
	var c configuracaoAutomacao
	if err == nil {
		err = json.Unmarshal(dados, &c)
	}
	return c, err
}
