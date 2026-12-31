package treinos

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"time"

	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/triagem"
	"treinopp/backend/internal/web"
)

type etapa struct {
	Estado   string            `json:"estado"`
	Versao   int64             `json:"versao"`
	Pergunta *triagem.Pergunta `json:"pergunta,omitempty"`
}
type painelTriagem struct {
	Roteiro string          `json:"roteiro,omitempty"`
	Pontos  []triagem.Ponto `json:"pontos,omitempty"`
	Figura  string          `json:"figura,omitempty"`
	etapa
	Idade        int              `json:"idade"`
	Modo         string           `json:"modo,omitempty"`
	Token        string           `json:"token,omitempty"`
	Whatsapp     bool             `json:"whatsapp"`
	Aplicativo   bool             `json:"aplicativo"`
	Envio        string           `json:"envio,omitempty"`
	AtualizadaEm *time.Time       `json:"atualizadaEm,omitempty"`
	Resumo       []triagem.Resumo `json:"resumo,omitempty"`
	Revisao      bool             `json:"revisao"`
	Objetivo     string           `json:"objetivo,omitempty"`
	Nivel        string           `json:"nivel,omitempty"`
	Frequencia   int              `json:"frequenciaSemanal,omitempty"`
	TreinoID     *int64           `json:"treinoId,omitempty"`
}
type respostaTriagem struct {
	triagem.Selecao
	Versao   int64  `json:"versao"`
	Pergunta string `json:"pergunta"`
	Opcao    string `json:"opcao"`
}

func (in respostaTriagem) aplicar(ctx context.Context, db *sql.DB, f *triagem.Ficha, s *ia.Servico) error {
	if f.Versao != in.Versao {
		return triagem.ErrVersao
	}
	if err := f.Responder(ctx, db, in.Pergunta, in.Opcao, in.Selecao); err != nil {
		return err
	}
	if in.Pergunta == "duracao" {
		return f.Complementar(ctx, db, s)
	}
	return nil
}

func erroTriagem(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ia.ErrAcesso):
		responderErro(w, errNegado)
	case errors.Is(err, triagem.ErrEntrada):
		responderErro(w, errDados)
	case errors.Is(err, triagem.ErrVersao):
		web.Error(w, 409, "conflito", "A ficha mudou. Atualize antes de continuar.")
	case errors.Is(err, triagem.ErrCanal):
		web.Error(w, 409, "conflito", "Verifique a conversa e a autorização do WhatsApp.")
	default:
		responderErro(w, err)
	}
}

// ResponderLink não expõe a identidade nem respostas anteriores.
func ResponderLink(db *sql.DB, s *ia.Servico) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		r.Body = http.MaxBytesReader(w, r.Body, 1024)
		var in struct {
			Token string `json:"token"`
			respostaTriagem
		}
		if !web.Decode(w, r, &in) {
			return
		}
		f, err := triagem.DoLink(r.Context(), db, in.Token)
		if err == nil && (in.Pergunta != "" || in.Opcao != "" || in.Versao != 0) {
			err = in.aplicar(r.Context(), db, &f, s)
		}
		if err != nil {
			erroTriagem(w, err)
			return
		}
		web.JSON(w, 200, etapa{f.Estado, f.Versao, f.Proxima()})
	}
}

func (a *api) acessoTriagem(w http.ResponseWriter, r *http.Request) (int64, int64, int64, bool) {
	w.Header().Set("Cache-Control", "no-store")
	academia, usuario, ok := a.membro(w, r, "admin", "treinador")
	if !ok {
		return 0, 0, 0, false
	}
	aluno, ok := idRota(w, r, "alunoId")
	if !ok {
		return 0, 0, 0, false
	}
	if err := autorizarAlunoIA(r, a.db, academia, usuario, aluno); err != nil {
		erroTriagem(w, err)
		return 0, 0, 0, false
	}
	return academia, usuario, aluno, true
}

func (a *api) triagemAluno(w http.ResponseWriter, r *http.Request) {
	academia, usuario, aluno, ok := a.acessoTriagem(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	var token string
	if r.Method == "POST" {
		var in struct {
			Acao         string `json:"acao"`
			Personalizar bool   `json:"personalizar"`
			Modo         string `json:"modo"`
			respostaTriagem
		}
		if !web.Decode(w, r, &in) {
			return
		}
		f, err := triagem.Buscar(ctx, a.db, academia, aluno)
		if err != nil {
			erroTriagem(w, err)
			return
		}
		if f.Versao != in.Versao {
			erroTriagem(w, triagem.ErrVersao)
			return
		}
		switch in.Acao {
		case "iniciar":
			token, err = triagem.Iniciar(ctx, a.db, academia, aluno, usuario, in.Versao, in.Modo, in.Personalizar)
		case "responder":
			if f.Modo != "presencial" {
				err = errNegado
			} else {
				err = in.aplicar(ctx, a.db, &f, a.inteligencia)
			}
		case "cancelar":
			err = f.Cancelar(ctx, a.db)
		default:
			err = errDados
		}
		if err != nil {
			erroTriagem(w, err)
			return
		}
	}
	f, err := triagem.Buscar(ctx, a.db, academia, aluno)
	if err != nil {
		erroTriagem(w, err)
		return
	}
	idade, err := triagem.Idade(ctx, a.db, academia, aluno)
	if err != nil {
		erroTriagem(w, err)
		return
	}
	p := painelTriagem{etapa: etapa{Estado: f.Estado, Versao: f.Versao}, Idade: idade, Modo: f.Modo, AtualizadaEm: f.AtualizadaEm, Token: token, Envio: f.Envio, TreinoID: f.TreinoID}
	if idade >= 18 {
		p.Aplicativo, err = triagem.AplicativoDisponivel(ctx, a.db, academia, aluno)
		if err != nil {
			erroTriagem(w, err)
			return
		}
		p.Whatsapp, err = triagem.Disponivel(ctx, a.db, academia, aluno, usuario)
		if err != nil {
			erroTriagem(w, err)
			return
		}
	}
	if f.Modo == "presencial" {
		p.Pergunta = f.Proxima()
	}
	if f.Estado == "concluida" {
		p.Resumo = f.Resumo()
		if r := f.Respostas["roteiro"]; r != "" {
			p.Roteiro = "padrao"
			if r == "personalizado" {
				p.Roteiro = r
			}
		}
		p.Pontos = f.Pontos()
		p.Figura = f.Respostas["figura"]
		p.Revisao = f.Revisao()
		p.Objetivo = f.Respostas["objetivo"]
		p.Nivel = f.Respostas["nivel"]
		p.Frequencia = f.Frequencia()
	}
	web.JSON(w, 200, p)
}

func (a *api) treinoIndividual(w http.ResponseWriter, r *http.Request) {
	academia, _, aluno, ok := a.acessoTriagem(w, r)
	if !ok {
		return
	}
	var in struct {
		Versao   int64  `json:"versao"`
		Modelo   modelo `json:"modelo"`
		Revisado bool   `json:"revisado"`
	}
	if !web.Decode(w, r, &in) {
		return
	}
	if !in.Revisado || in.Versao < 1 || !in.Modelo.valido() {
		responderErro(w, errDados)
		return
	}
	id, err := a.gravarIndividual(r, academia, aluno, in.Versao, in.Modelo)
	if err != nil {
		erroTriagem(w, err)
		return
	}
	criado(w, id)
}

func (a *api) gravarIndividual(r *http.Request, academia, aluno, versao int64, m modelo) (int64, error) {
	ctx := r.Context()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	if err = alunoAtivo(r, tx, academia, aluno); err != nil {
		return 0, err
	}
	var anterior *int64
	err = tx.QueryRowContext(ctx, `SELECT treino_id FROM triagens_treino WHERE academia_id=$1 AND aluno_id=$2 AND versao=$3 AND estado='concluida' FOR UPDATE`, academia, aluno, versao).Scan(&anterior)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, triagem.ErrVersao
	}
	if err != nil {
		return 0, err
	}
	if anterior != nil {
		return *anterior, nil
	}
	if err = validarReferencias(r, tx, academia, m.Exercicios, nil); err != nil {
		return 0, err
	}
	// O contrato móvel requer modeloId. Uma origem arquivada por academia
	// preserva esse contrato sem publicar dados individuais na biblioteca.
	var origem, id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO modelos_treino(academia_id,nome,arquivado_em,individual)
 VALUES ($1,'Prescrição individual',now(),true)
 ON CONFLICT (academia_id) WHERE individual DO UPDATE SET individual=true RETURNING id`, academia).Scan(&origem)
	if err != nil {
		return 0, err
	}
	err = tx.QueryRowContext(ctx, `INSERT INTO treinos(academia_id,aluno_id,modelo_id,nome,tipo,frequencia_semanal,orientacoes)
 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, academia, aluno, origem, m.Nome, m.Tipo, m.FrequenciaSemanal, m.Orientacoes).Scan(&id)
	if err != nil {
		return 0, err
	}
	for i, e := range m.Exercicios {
		if err = gravarExercicio(r, tx, academia, id, i, e); err != nil {
			return 0, err
		}
	}
	if _, err = tx.ExecContext(ctx, `UPDATE triagens_treino SET treino_id=$3 WHERE academia_id=$1 AND aluno_id=$2`, academia, aluno, id); err != nil {
		return 0, err
	}
	return id, tx.Commit()
}
