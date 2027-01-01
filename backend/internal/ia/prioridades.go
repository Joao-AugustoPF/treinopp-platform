package ia

import (
	"database/sql"
	"net/http"
	"time"

	"treinopp/backend/internal/web"
)

type prioridade struct {
	AlunoID int64      `json:"alunoId"`
	Nome    string     `json:"nome"`
	Motivo  string     `json:"motivo"`
	Dias    int        `json:"dias"`
	Horario *time.Time `json:"horario,omitempty"`
}

type resumoDia struct {
	Aulas       int          `json:"aulas"`
	Avaliacoes  int          `json:"avaliacoes"`
	Ausentes    int          `json:"ausentes"`
	Concluidos  int          `json:"concluidos"`
	Dias        int          `json:"dias"`
	Prioridades []prioridade `json:"prioridades"`
}

// O resumo individual fica no painel. Só totais sem identificadores podem ser
// anexados pelo operador a um pedido de análise no chat.
const listaDoDia = `WITH equipe AS (
 SELECT e.*,g.fuso,(now() AT TIME ZONE g.fuso)::date AS hoje,coalesce((w.regras->>'dias')::int,7) AS dias
 FROM wa_equipe e JOIN academias g ON g.id=e.academia_id
 LEFT JOIN wa_assistentes w USING(academia_id,usuario_id) WHERE e.academia_id=$1 AND e.usuario_id=$2
), alunos_visiveis AS (
 SELECT al.id,al.nome,e.dias,e.fuso,e.hoje,e.admin OR e.treinador_id=al.treinador_id AS treino,
 a.dias_sem_atividade,ultima.concluido_em,av.inicio,
 EXISTS(SELECT 1 FROM wa_acoes_agente q JOIN wa_conversas c ON c.academia_id=q.academia_id AND c.id=q.conversa_id
 WHERE q.academia_id=al.academia_id AND c.aluno_id=al.id AND c.substituida_em IS NULL AND q.categoria='sensivel' AND q.estado='humano') AS encaminhar
 FROM equipe e JOIN alunos al ON al.academia_id=e.academia_id AND al.status='ativo' AND (e.gestao OR al.treinador_id=e.treinador_id)
 JOIN atividade_alunos a ON a.academia_id=al.academia_id AND a.aluno_id=al.id
 LEFT JOIN vinculos v ON v.academia_id=al.academia_id AND v.usuario_id=al.usuario_id
 LEFT JOIN LATERAL(SELECT max(t.concluido_em) AS concluido_em FROM treinos t WHERE t.academia_id=al.academia_id AND t.aluno_id=al.id) ultima ON true
 LEFT JOIN LATERAL(SELECT min(av.inicio) AS inicio FROM avaliacoes av WHERE av.academia_id=al.academia_id AND av.aluno_id=al.id
 AND av.cancelada_em IS NULL AND av.inicio>=now() AND (av.inicio AT TIME ZONE e.fuso)::date=e.hoje AND (e.gestao OR av.treinador_id=e.treinador_id)) av ON true
 WHERE al.usuario_id IS NULL OR v.ativo
), fatos AS (
 SELECT *,least(dias_sem_atividade,hoje-(concluido_em AT TIME ZONE fuso)::date) AS ausencia FROM alunos_visiveis
), prioridades AS (
 SELECT id,nome,inicio,CASE WHEN treino THEN ausencia ELSE 0 END AS dias,
 CASE WHEN treino AND encaminhar THEN 'triagem' WHEN inicio IS NOT NULL THEN 'avaliacao' WHEN treino AND ausencia>=dias THEN 'ausencia'
 WHEN treino AND (concluido_em AT TIME ZONE fuso)::date=hoje THEN 'conclusao' END AS motivo
 FROM fatos
), totais AS (
 SELECT e.dias,(SELECT count(*) FROM aulas a WHERE a.academia_id=$1 AND (e.gestao OR a.treinador_id=e.treinador_id)
 AND (a.inicio AT TIME ZONE e.fuso)::date=e.hoje AND a.status<>'cancelled') AS aulas,
 (SELECT count(*) FROM avaliacoes av WHERE av.academia_id=$1 AND (e.gestao OR av.treinador_id=e.treinador_id)
 AND (av.inicio AT TIME ZONE e.fuso)::date=e.hoje AND av.cancelada_em IS NULL) AS avaliacoes,
 (SELECT count(*) FROM fatos f WHERE f.treino AND f.ausencia>=f.dias) AS ausentes,
 (SELECT count(*) FROM treinos t JOIN fatos f ON f.id=t.aluno_id AND f.treino WHERE t.academia_id=$1 AND (t.concluido_em AT TIME ZONE e.fuso)::date=e.hoje) AS concluidos
 FROM equipe e
)
SELECT t.dias,t.aulas,t.avaliacoes,t.ausentes,t.concluidos,coalesce(p.id,0),coalesce(p.nome,''),coalesce(p.motivo,''),coalesce(p.dias,0),p.inicio
FROM totais t LEFT JOIN prioridades p ON p.motivo IS NOT NULL
ORDER BY (p.motivo='triagem') DESC,p.inicio NULLS LAST,CASE p.motivo WHEN 'ausencia' THEN 1 ELSE 2 END,p.dias DESC,p.id LIMIT 12`

func prioridadesHoje(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acessoEquipe(w, r, db, false)
		if !ok {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		rows, err := db.QueryContext(r.Context(), listaDoDia, a, u)
		if err != nil {
			ErroHTTP(w, ErrInterno)
			return
		}
		defer rows.Close()
		d := resumoDia{Prioridades: []prioridade{}}
		for rows.Next() {
			var p prioridade
			if rows.Scan(&d.Dias, &d.Aulas, &d.Avaliacoes, &d.Ausentes, &d.Concluidos, &p.AlunoID, &p.Nome, &p.Motivo, &p.Dias, &p.Horario) != nil {
				ErroHTTP(w, ErrInterno)
				return
			}
			if p.AlunoID != 0 {
				d.Prioridades = append(d.Prioridades, p)
			}
		}
		if rows.Err() != nil {
			ErroHTTP(w, ErrInterno)
			return
		}
		if d.Dias == 0 {
			ErroHTTP(w, ErrAcesso)
			return
		}
		web.JSON(w, 200, d)
	}
}
