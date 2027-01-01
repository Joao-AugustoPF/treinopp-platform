package whatsapp

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

type duracaoTreino struct {
	Minutos    int       `json:"minutos"`
	Atualizado time.Time `json:"atualizadoEm"`
}

func registrarTreinosCurtos(mux *http.ServeMux, db *sql.DB) {
	const rota = "/v1/academias/{id}/whatsapp/assistentes/treinos/{treinoId}"
	handler := func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acesso.Require(w, r, db, "admin", "treinador")
		if !ok {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		id, err := strconv.ParseInt(r.PathValue("treinoId"), 10, 64)
		if err != nil || id < 1 {
			responder(w, errDados)
			return
		}
		var b duracaoTreino
		if r.Method == "PUT" {
			if !web.Decode(w, r, &b) {
				return
			}
			if b.Minutos != 0 && (b.Minutos < 5 || b.Minutos > 180) || b.Atualizado.IsZero() {
				responder(w, errDados)
				return
			}
		}
		d, err := duracaoAprovada(r.Context(), db, a, u, id, b)
		if err != nil {
			responder(w, err)
			return
		}
		web.JSON(w, 200, d)
	}
	mux.HandleFunc("GET "+rota, handler)
	mux.HandleFunc("PUT "+rota, handler)
}

func duracaoAprovada(ctx context.Context, db *sql.DB, a, u, id int64, b duracaoTreino) (duracaoTreino, error) {
	var d duracaoTreino
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return d, err
	}
	defer tx.Rollback()
	var concluido bool
	err = tx.QueryRowContext(ctx, `SELECT t.atualizado_em,coalesce(curto.minutos,0),t.concluido_em IS NOT NULL FROM treinos t
 JOIN alunos al ON al.academia_id=t.academia_id AND al.id=t.aluno_id
 JOIN wa_equipe e ON e.academia_id=t.academia_id AND e.usuario_id=$2 AND (e.admin OR e.treinador_id=al.treinador_id)
 LEFT JOIN wa_treinos_curtos curto ON t.concluido_em IS NULL AND curto.academia_id=t.academia_id AND curto.treino_id=t.id AND curto.versao_treino=t.atualizado_em
 WHERE t.academia_id=$1 AND t.id=$3 FOR UPDATE OF t`, a, u, id).Scan(&d.Atualizado, &d.Minutos, &concluido)
	if err != nil || b.Atualizado.IsZero() {
		return d, err
	}
	if concluido || !b.Atualizado.Equal(d.Atualizado) {
		return d, errConflito
	}
	if b.Minutos == 0 {
		_, err = tx.ExecContext(ctx, "DELETE FROM wa_treinos_curtos WHERE academia_id=$1 AND treino_id=$2", a, id)
	} else {
		_, err = tx.ExecContext(ctx, `INSERT INTO wa_treinos_curtos(academia_id,treino_id,usuario_id,minutos,versao_treino) VALUES ($1,$2,$3,$4,$5)
  ON CONFLICT(academia_id,treino_id) DO UPDATE SET usuario_id=excluded.usuario_id,minutos=excluded.minutos,versao_treino=excluded.versao_treino`, a, id, u, b.Minutos, b.Atualizado)
	}
	if err != nil {
		return d, err
	}
	return b, tx.Commit()
}

var duracaoPedida = regexp.MustCompile(`\b([0-9]{1,3}) ?(?:minutos?|min|m)\b`)

func minutosLivres(texto string) int {
	if m := duracaoPedida.FindStringSubmatch(texto); m != nil {
		n, _ := strconv.Atoi(m[1])
		return max(n, 1)
	}
	if strings.Contains(texto, "meia hora") {
		return 30
	}
	return 0
}

type passoTreino struct {
	nome, descricao                      string
	series, repeticoes, gramas, descanso int
	video                                int64
}

func formatarPasso(p passoTreino) string {
	frase := fmt.Sprintf("%s · %d × %d", p.nome, p.series, p.repeticoes)
	if p.gramas > 0 {
		frase += " · " + strings.Replace(strconv.FormatFloat(float64(p.gramas)/1000, 'f', -1, 64), ".", ",", 1) + " kg"
	}
	if p.descanso > 0 {
		frase += fmt.Sprintf(" · %d s de descanso", p.descanso)
	}
	return frase
}

func (e evento) treino(ctx context.Context, db *sql.DB, texto string, minutos int) (proposta, error) {
	if !e.privado() || e.regras.Treino == "humano" {
		return humano("treino", "Conferir o treino e a autorização do aluno"), nil
	}
	var id int64
	var nome string
	var atualizado time.Time
	var duracao int
	execucao := contem(texto, "video", "execucao", "como fazer", "como faco", "explica", "demonstracao")
	// O número pedido pelo aluno pertence à lista enviada, inclusive se o personal
	// atribuiu outro treino entre a oferta de uma versão curta e a pergunta.
	err := db.QueryRowContext(ctx, `WITH anterior AS (
  SELECT q.dados FROM wa_acoes_agente q JOIN wa_mensagens m ON m.academia_id=q.academia_id AND m.chave='agente:'||q.id
  WHERE q.academia_id=$1 AND q.conversa_id=$4 AND q.usuario_id=$5 AND $6::boolean AND q.estado='enviada' AND q.dados ? 'treino'
  AND m.estado IN ('enviada','entregue','lida') AND m.ocorrida_em>now()-interval '30 minutes'
  AND m.id=(SELECT id FROM wa_mensagens WHERE academia_id=$1 AND conversa_id=$4 AND id<$7 ORDER BY id DESC LIMIT 1)
 ) SELECT t.id,t.nome,t.atualizado_em,coalesce(d.minutos,0) FROM treinos t LEFT JOIN anterior x ON true
 LEFT JOIN wa_treinos_curtos d ON d.academia_id=t.academia_id AND d.treino_id=t.id AND d.versao_treino=t.atualizado_em
 WHERE t.academia_id=$1 AND t.aluno_id=$2 AND t.concluido_em IS NULL AND ($3::int=0 OR d.minutos<=$3)
 AND acesso_atividades(t.academia_id,t.aluno_id)='liberado'
 AND (x.dados IS NULL OR (t.id=(x.dados->>'treino')::bigint AND t.atualizado_em=(x.dados->>'versaoTreino')::timestamptz
 AND (NOT (x.dados ? 'duracao') OR d.minutos=(x.dados->>'duracao')::int)))
 ORDER BY CASE WHEN $3>0 THEN d.minutos END DESC,t.criado_em DESC,t.id DESC LIMIT 1`, e.a, e.aluno, minutos, e.c, e.u, execucao, e.m).Scan(&id, &nome, &atualizado, &duracao)
	if errors.Is(err, sql.ErrNoRows) {
		if minutos > 0 {
			return humano("treino", fmt.Sprintf("Revisar opção de até %d minutos", minutos)), nil
		}
		return humano("treino", "Atribuir treino ao aluno"), nil
	}
	if err != nil {
		return proposta{}, err
	}
	rows, err := db.QueryContext(ctx, `SELECT nome,descricao,series,repeticoes,peso_gramas,descanso_segundos,coalesce(video_id,0) FROM treino_exercicios WHERE academia_id=$1 AND treino_id=$2 ORDER BY posicao`, e.a, id)
	if err != nil {
		return proposta{}, err
	}
	defer rows.Close()
	var passos []passoTreino
	for rows.Next() {
		var p passoTreino
		if err = rows.Scan(&p.nome, &p.descricao, &p.series, &p.repeticoes, &p.gramas, &p.descanso, &p.video); err != nil {
			return proposta{}, err
		}
		passos = append(passos, p)
	}
	if err = rows.Err(); err != nil {
		return proposta{}, err
	}
	if len(passos) == 0 {
		return humano("treino", "Conferir a prescrição"), nil
	}
	dados := dadosAcao{Privado: true, Treino: id, VersaoTreino: &atualizado}
	titulo := "Treino atribuído"
	corpo := nome
	if minutos > 0 {
		dados.Duracao = duracao
		titulo = "Opção aprovada pelo treinador"
		corpo += fmt.Sprintf(" · %d min", duracao)
	}
	if execucao {
		alvo := selecionarPasso(texto, passos)
		if alvo < 0 {
			corpo = "Qual exercício? Responda com VÍDEO e o número."
			for i, x := range passos {
				corpo += fmt.Sprintf("\n%d. %s", i+1, x.nome)
			}
		} else {
			x := passos[alvo]
			if x.descricao == "" && x.video == 0 {
				return humano("treino", "Explicar a execução ao aluno"), nil
			}
			titulo = "Execução do exercício"
			corpo = strings.TrimSpace(formatarPasso(x) + "\n" + x.descricao)
			dados.Video = x.video
			if strings.Contains(texto, "video") && x.video == 0 {
				corpo += "\nAinda não há vídeo para este exercício."
			}
		}
	} else {
		for i, x := range passos {
			corpo += fmt.Sprintf("\n%d. %s", i+1, formatarPasso(x))
		}
		corpo += "\nPara ver a execução, envie VÍDEO e o número."
	}
	if !seguroParaCompartilhar(corpo) || len([]rune(corpo)) > 3750 {
		return humano("treino", "Conferir a ficha antes de compartilhar"), nil
	}
	p := resposta("treino", titulo, corpo, e.regras.Treino)
	p.dados = dados
	return p, nil
}

func selecionarPasso(texto string, passos []passoTreino) int {
	for _, termo := range strings.Fields(texto) {
		if n, err := strconv.Atoi(termo); err == nil {
			if n >= 1 && n <= len(passos) {
				return n - 1
			}
			return -1
		}
	}
	selecionado := -1
	for i, x := range passos {
		nome := normalizarPedido(x.nome)
		if nome != "" && strings.Contains(texto, nome) {
			return i
		}
		for _, termo := range strings.Fields(nome) {
			if len(termo) >= 4 && strings.Contains(" "+texto+" ", " "+termo+" ") {
				if selecionado != -1 {
					return -1
				}
				selecionado = i
				break
			}
		}
	}
	if len(passos) == 1 && contem(texto, "video", "execucao") && len(strings.Fields(texto)) == 1 {
		return 0
	}
	return selecionado
}
