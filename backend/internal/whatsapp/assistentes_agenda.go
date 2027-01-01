package whatsapp

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"treinopp/backend/internal/agenda"
	"treinopp/backend/internal/treinos"
)

type visita struct {
	ID       int64     `json:"id"`
	Conversa int64     `json:"conversaId"`
	Inicio   time.Time `json:"inicio"`
	Local    string    `json:"local"`
}

func listarVisitas(ctx context.Context, db *sql.DB, a, u int64) ([]visita, error) {
	rows, err := db.QueryContext(ctx, `SELECT v.id,v.conversa_id,v.inicio,v.local FROM wa_visitas v
 JOIN wa_conversas c ON c.academia_id=v.academia_id AND c.id=v.conversa_id
 JOIN wa_equipe e ON e.academia_id=c.academia_id AND e.usuario_id=$2
 WHERE v.academia_id=$1 AND (e.gestao OR (e.treinador_id=v.treinador_id AND c.responsavel_id=$2))
 AND v.inicio>now() AND v.cancelada_em IS NULL ORDER BY v.inicio LIMIT 80`, a, u)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	lista := []visita{}
	for rows.Next() {
		var v visita
		if err = rows.Scan(&v.ID, &v.Conversa, &v.Inicio, &v.Local); err != nil {
			return nil, err
		}
		lista = append(lista, v)
	}
	return lista, rows.Err()
}
func cancelarVisita(ctx context.Context, db *sql.DB, a, u, id int64) error {
	return db.QueryRowContext(ctx, `UPDATE wa_visitas v SET cancelada_em=clock_timestamp() FROM wa_conversas c JOIN wa_equipe e USING(academia_id)
 WHERE v.academia_id=$1 AND v.id=$3 AND c.academia_id=v.academia_id AND c.id=v.conversa_id AND e.usuario_id=$2
 AND (e.gestao OR (e.treinador_id=v.treinador_id AND c.responsavel_id=$2)) AND v.inicio>now() RETURNING v.id`, a, u, id).Scan(&id)
}

type destinoAgenda struct {
	Treinador      int64      `json:"treinador"`
	Anterior       int64      `json:"anterior,omitempty"`
	InicioAnterior *time.Time `json:"inicioAnterior,omitempty"`
}
type oferta struct {
	destinoAgenda
	Opcoes []agenda.HorarioOferecido `json:"opcoes"`
}
type agendamento struct {
	destinoAgenda
	Escolha agenda.HorarioOferecido `json:"escolha"`
}

var confirmarOpcao = regexp.MustCompile(`^confirmar ([123])$`)

func (e evento) oferecer(ctx context.Context, db *sql.DB, turno string, remarcar bool) (proposta, error) {
	if e.regras.Agenda == "humano" || e.aluno != 0 && !e.consentido {
		return humano("agenda", "Combinar um horário"), nil
	}
	if turno != "" {
		if err := e.lembrar(ctx, db, turno, ""); err != nil {
			return proposta{}, err
		}
	} else {
		turno = e.memoria.Turno
	}
	tx, err := db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true, Isolation: sql.LevelRepeatableRead})
	if err != nil {
		return proposta{}, err
	}
	defer tx.Rollback()
	var dest destinoAgenda
	assunto := "Avaliação"
	if e.aluno == 0 {
		assunto = "Visita"
	}
	if remarcar || e.aluno == 0 {
		consulta := `SELECT id,treinador_id,inicio FROM avaliacoes WHERE academia_id=$1 AND aluno_id=$2 AND cancelada_em IS NULL AND inicio>now() ORDER BY inicio,id LIMIT 1`
		alvo := e.aluno
		if alvo == 0 {
			consulta = `SELECT id,treinador_id,inicio FROM wa_visitas WHERE academia_id=$1 AND conversa_id=$2 AND cancelada_em IS NULL AND inicio>now() ORDER BY inicio,id LIMIT 1`
			alvo = e.c
		}
		err = tx.QueryRowContext(ctx, consulta, e.a, alvo).Scan(&dest.Anterior, &dest.Treinador, &dest.InicioAnterior)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return proposta{}, err
		}
		if remarcar && dest.Anterior == 0 {
			return humano("agenda", "Localizar o horário para remarcar"), nil
		}
		if dest.Anterior != 0 && (!e.gestao && dest.Treinador != e.treinador || !remarcar) {
			return humano("agenda", "Conferir a reserva existente"), nil
		}
	}
	candidatos := []int64{dest.Treinador}
	if dest.Treinador == 0 {
		candidatos = nil
		rows, err := tx.QueryContext(ctx, `SELECT t.id FROM treinadores t LEFT JOIN alunos al ON al.academia_id=t.academia_id AND al.id=$2
  WHERE t.academia_id=$1 AND t.status='ativo' AND ($3 OR t.id=$4)
  AND EXISTS(SELECT 1 FROM disponibilidade_semanal d WHERE d.academia_id=t.academia_id AND d.treinador_id=t.id)
  ORDER BY (t.id=al.treinador_id) DESC NULLS LAST,(t.id=$4) DESC,t.id LIMIT 8`, e.a, e.aluno, e.gestao, e.treinador)
		if err != nil {
			return proposta{}, err
		}
		defer rows.Close()
		for rows.Next() {
			var id int64
			if err := rows.Scan(&id); err != nil {
				return proposta{}, err
			}
			candidatos = append(candidatos, id)
		}
		if err := rows.Err(); err != nil {
			return proposta{}, err
		}
		if len(candidatos) == 0 {
			return humano("agenda", "Publicar horários ou combinar com o aluno"), nil
		}
	}
	var livres []agenda.HorarioOferecido
	for _, treinador := range candidatos {
		livres, err = agenda.ProximosHorarios(ctx, tx, e.a, treinador, turno)
		if err != nil {
			return proposta{}, err
		}
		if len(livres) > 0 {
			dest.Treinador = treinador
			break
		}
	}
	if len(livres) == 0 {
		return humano("agenda", "Sugerir alternativas de horário"), nil
	}
	texto := assunto + " · horário local"
	if dest.InicioAnterior != nil {
		texto = "Remarcar " + strings.ToLower(assunto) + " de " + dest.InicioAnterior.In(livres[0].Inicio.Location()).Format("02/01 15:04")
	}
	for i, h := range livres {
		texto += fmt.Sprintf("\n%d. %s · %s", i+1, h.Inicio.Format("02/01 15:04"), h.Local)
	}
	texto += "\nResponda CONFIRMAR e o número da opção. Exemplo: CONFIRMAR 1."
	p := resposta("agenda", "Oferecer horários", texto, e.regras.Agenda)
	p.dados.Horarios = &oferta{dest, livres}
	return p, nil
}

func (e evento) escolherHorario(ctx context.Context, db *sql.DB, indice int) (proposta, error) {
	rever := humano("agenda", "Conferir opção e disponibilidade")
	if e.regras.Agenda == "humano" || e.aluno > 0 && !e.consentido {
		return rever, nil
	}
	var raw []byte
	err := db.QueryRowContext(ctx, `SELECT q.dados->'horarios' FROM wa_acoes_agente q JOIN wa_mensagens m ON m.academia_id=q.academia_id AND m.chave='agente:'||q.id
 JOIN wa_contexto_assistentes c ON c.academia_id=q.academia_id AND c.usuario_id=q.usuario_id AND c.conversa_id=q.conversa_id AND c.versao=q.versao AND c.geracao=q.geracao
 WHERE q.academia_id=$1 AND q.usuario_id=$2 AND q.conversa_id=$3 AND q.estado='enviada' AND q.dados ? 'horarios'
 AND m.estado IN ('enviada','entregue','lida') AND m.ocorrida_em>now()-interval '30 minutes'
 AND m.id=(SELECT id FROM wa_mensagens WHERE academia_id=$1 AND conversa_id=$3 AND id<$4 ORDER BY id DESC LIMIT 1)`, e.a, e.u, e.c, e.m).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return rever, nil
	}
	if err != nil {
		return proposta{}, err
	}
	var o oferta
	if err = json.Unmarshal(raw, &o); err != nil {
		return proposta{}, err
	}
	if indice < 0 || indice >= len(o.Opcoes) || !o.Opcoes[indice].Inicio.After(time.Now()) {
		return rever, nil
	}
	h := o.Opcoes[indice]
	tipo := "Avaliação confirmada"
	if e.aluno == 0 {
		tipo = "Visita confirmada"
	}
	p := resposta("agenda", "Confirmar na agenda", tipo+" · "+h.Inicio.Format("02/01 15:04")+" · "+h.Local, e.regras.Agenda)
	p.dados.Marcar = &agendamento{o.destinoAgenda, h}
	return p, nil
}

func (d agendamento) reservar(ctx context.Context, tx *sql.Tx, a, u, c, aluno int64) (int64, error) {
	h := d.Escolha
	if aluno > 0 {
		if err := treinos.BloquearAlunoAvaliacao(ctx, tx, a, aluno, d.Anterior, h.Inicio, true); err != nil {
			return 0, errConflito
		}
	}
	var treinador int64
	err := tx.QueryRowContext(ctx, `SELECT t.id FROM treinadores t JOIN wa_equipe e ON e.academia_id=t.academia_id
 WHERE t.academia_id=$1 AND t.id=$2 AND t.status='ativo' AND e.usuario_id=$3 AND (e.gestao OR e.treinador_id=t.id)
 FOR NO KEY UPDATE OF t`, a, d.Treinador, u).Scan(&treinador)
	if err != nil {
		return 0, errConflito
	}
	local, err := agenda.VerificarHorarioDisponivel(ctx, tx, a, treinador, 0, h.Inicio, h.Fim)
	if err != nil || local != h.Local {
		return 0, errConflito
	}
	var id int64
	if aluno == 0 {
		if d.Anterior == 0 {
			err = tx.QueryRowContext(ctx, `INSERT INTO wa_visitas(academia_id,treinador_id,conversa_id,inicio,fim,local)
   SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS(SELECT 1 FROM wa_visitas WHERE academia_id=$1 AND conversa_id=$3 AND inicio>now() AND cancelada_em IS NULL) RETURNING id`, a, treinador, c, h.Inicio, h.Fim, local).Scan(&id)
		} else {
			err = tx.QueryRowContext(ctx, `UPDATE wa_visitas SET inicio=$4,fim=$5,local=$6 WHERE academia_id=$1 AND treinador_id=$2 AND conversa_id=$3 AND id=$7 AND inicio=$8 AND inicio>now() AND cancelada_em IS NULL RETURNING id`, a, treinador, c, h.Inicio, h.Fim, local, d.Anterior, d.InicioAnterior).Scan(&id)
		}
	} else if d.Anterior == 0 {
		err = tx.QueryRowContext(ctx, `INSERT INTO avaliacoes(academia_id,treinador_id,aluno_id,inicio,fim,local) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, a, treinador, aluno, h.Inicio, h.Fim, local).Scan(&id)
	} else {
		err = tx.QueryRowContext(ctx, `UPDATE avaliacoes SET inicio=$4,fim=$5,local=$6 WHERE academia_id=$1 AND treinador_id=$2 AND aluno_id=$3 AND id=$7 AND inicio=$8 AND inicio>now() AND cancelada_em IS NULL RETURNING id`, a, treinador, aluno, h.Inicio, h.Fim, local, d.Anterior, d.InicioAnterior).Scan(&id)
	}
	if err != nil {
		return 0, errConflito
	}
	return id, nil
}
