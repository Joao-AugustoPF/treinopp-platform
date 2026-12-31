package central

import (
	"encoding/json"
	"net/http"
	"strings"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

// A prioridade e os contadores usam a mesma fotografia da carteira inteira.
const carteira = `WITH carteira AS (
 SELECT a.id,a.nome,a.status,t.nome AS treino,t.id AS treino_id,
 CASE WHEN EXISTS (SELECT 1 FROM papeis_do_vinculo WHERE academia_id=$1 AND usuario_id=$2 AND papel='admin')
 THEN a.foto_id END AS foto_id,
 v.dias_sem_atividade,v.ultima_atividade,c.retorno_em,
 coalesce(c.retorno_em<=(now() AT TIME ZONE g.fuso)::date,false) AS retornar
 FROM alunos a JOIN academias g ON g.id=a.academia_id
 JOIN atividade_alunos v ON (v.academia_id,v.aluno_id)=(a.academia_id,a.id)
 LEFT JOIN LATERAL (SELECT id,nome FROM treinos
 WHERE academia_id=$1 AND aluno_id=a.id AND concluido_em IS NULL
 ORDER BY criado_em DESC,id DESC LIMIT 1) t ON true
 LEFT JOIN LATERAL (SELECT retorno_em FROM acompanhamentos
 WHERE academia_id=$1 AND aluno_id=a.id ORDER BY criado_em DESC,id DESC LIMIT 1) c ON true
 WHERE a.academia_id=$1 AND strpos(lower(a.nome),lower($3))>0
 AND EXISTS(SELECT 1 FROM papeis_do_vinculo p JOIN vinculos vi USING(academia_id,usuario_id)
 WHERE vi.ativo AND p.academia_id=$1 AND p.usuario_id=$2 AND
 (p.papel='admin' OR (p.papel='treinador' AND EXISTS(SELECT 1 FROM treinadores tr
 WHERE tr.academia_id=$1 AND tr.id=a.treinador_id AND tr.usuario_id=$2 AND tr.status='ativo'))))
 ), filtrados AS (
 SELECT * FROM carteira WHERE $4='todos' OR ($4='retornos' AND retornar)
 OR ($4='inativos' AND dias_sem_atividade>=14 AND status='ativo')
 OR ($4='semTreino' AND treino_id IS NULL AND status='ativo')
 ), pagina AS (
 SELECT * FROM filtrados ORDER BY retornar DESC, retorno_em ASC NULLS LAST,dias_sem_atividade DESC,nome,id LIMIT $5 OFFSET $6
 )
 SELECT jsonb_build_object('todos',count(*),'total',(SELECT count(*) FROM filtrados),
 'retornos',count(*) FILTER (WHERE retornar),
 'inativos',count(*) FILTER (WHERE dias_sem_atividade>=14 AND status='ativo'),
 'semTreino',count(*) FILTER (WHERE treino_id IS NULL AND status='ativo'),
 'items',(SELECT coalesce(jsonb_agg(jsonb_build_object(
 'id',id,'nome',nome,'status',status,'treinoId',treino_id,'treino',treino,'retornoEm',retorno_em,'retornar',retornar,
 'temTreinoConcluido',EXISTS(SELECT 1 FROM treinos t WHERE t.academia_id=$1 AND t.aluno_id=p.id AND t.concluido_em IS NOT NULL),
 'ultimaAtividade',ultima_atividade,'diasSemAtividade',dias_sem_atividade,
 'seriesFeitas',(SELECT count(*) FROM series_realizadas WHERE academia_id=$1 AND treino_id=p.treino_id),
 'seriesPrevistas',(SELECT coalesce(sum(series),0) FROM treino_exercicios WHERE academia_id=$1 AND treino_id=p.treino_id))
 || CASE WHEN p.foto_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('fotoId',p.foto_id) END
 ORDER BY retornar DESC,retorno_em ASC NULLS LAST,dias_sem_atividade DESC,nome,id),'[]'::jsonb) FROM pagina p))
 FROM carteira`

func (a api) alunos(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	unidade, usuario, ok := acesso.Require(w, r, a.db, "admin", "treinador")
	if !ok {
		return
	}
	page, size, ok := web.Pagination(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	nome := strings.TrimSpace(q.Get("q"))
	filtro := q.Get("filtro")
	if len(q["filtro"]) > 1 || len(q["q"]) > 1 || !utf8.ValidString(nome) || strings.ContainsRune(nome, 0) || utf8.RuneCountInString(nome) > 160 {
		invalido(w)
		return
	}
	switch filtro {
	case "":
		filtro = "todos"
	case "todos", "retornos", "inativos", "semTreino":
	default:
		invalido(w)
		return
	}
	var dados json.RawMessage
	if err := a.db.QueryRowContext(r.Context(), carteira, unidade, usuario, nome, filtro, size, page*size).Scan(&dados); err != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, dados)
}
