package treinos

import (
	"net/http"

	"treinopp/backend/internal/triagem"
	"treinopp/backend/internal/web"
)

// A conta determina o aluno. O app recebe só a etapa atual, nunca o resumo clínico da equipe.
func (a *api) minhaTriagem(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	academia, usuario, ok := a.membro(w, r, "aluno")
	if !ok {
		return
	}
	ctx := r.Context()
	var aluno int64
	err := a.db.QueryRowContext(ctx, `SELECT id FROM alunos
		WHERE academia_id=$1 AND usuario_id=$2 AND status='ativo'`, academia, usuario).Scan(&aluno)
	if err != nil {
		erroTriagem(w, err)
		return
	}
	f, err := triagem.Buscar(ctx, a.db, academia, aluno)
	if err != nil {
		erroTriagem(w, err)
		return
	}
	if f.Modo != "app" {
		if r.Method == http.MethodPost {
			erroTriagem(w, triagem.ErrVersao)
			return
		}
		web.JSON(w, 200, etapa{Estado: "nova"})
		return
	}
	idade, err := triagem.Idade(ctx, a.db, academia, aluno)
	if err != nil {
		erroTriagem(w, err)
		return
	}
	if idade < 18 {
		responderErro(w, errNegado)
		return
	}
	if r.Method == http.MethodPost {
		var in respostaTriagem
		if !web.Decode(w, r, &in) {
			return
		}
		if in.Versao < 1 || in.Pergunta == "" || in.Opcao == "" {
			responderErro(w, errDados)
			return
		}
		if err := in.aplicar(ctx, a.db, &f, a.inteligencia); err != nil {
			erroTriagem(w, err)
			return
		}
	}
	web.JSON(w, 200, etapa{Estado: f.Estado, Versao: f.Versao, Pergunta: f.Proxima()})
}
