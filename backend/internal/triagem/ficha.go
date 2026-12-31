package triagem

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"time"
)

var ErrVersao = errors.New("triagem desatualizada")
var ErrEntrada = errors.New("resposta inválida")
var ErrCanal = errors.New("canal indisponível")

type Ficha struct {
	Academia, Aluno, Autor, Versao, Conversa int64
	Estado, Modo, Envio                      string
	Idade                                    int
	Respostas                                map[string]string
	TreinoID                                 *int64
	AtualizadaEm                             *time.Time
}

type consulta interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

func Idade(ctx context.Context, db consulta, academia, aluno int64) (int, error) {
	var anos int
	err := db.QueryRowContext(ctx, `SELECT date_part('year',age((now() AT TIME ZONE e.fuso)::date,a.data_nascimento))::integer
 FROM alunos a JOIN academias e ON e.id=a.academia_id LEFT JOIN vinculos v ON v.academia_id=a.academia_id AND v.usuario_id=a.usuario_id
 WHERE a.academia_id=$1 AND a.id=$2 AND a.status='ativo' AND coalesce(v.ativo,true)`, academia, aluno).Scan(&anos)
	return anos, err
}

func Buscar(ctx context.Context, db consulta, academia, aluno int64) (Ficha, error) {
	f := Ficha{Academia: academia, Aluno: aluno, Estado: "nova"}
	var dados []byte
	err := db.QueryRowContext(ctx, `SELECT autor_id,versao,modo,CASE WHEN estado='aberta' AND expira_em<=now() THEN 'expirada' ELSE estado END,
 idade,respostas,coalesce(conversa_id,0),coalesce(envio,''),treino_id,atualizada_em
 FROM triagens_treino WHERE academia_id=$1 AND aluno_id=$2`, academia, aluno).
		Scan(&f.Autor, &f.Versao, &f.Modo, &f.Estado, &f.Idade, &dados, &f.Conversa, &f.Envio, &f.TreinoID, &f.AtualizadaEm)
	if errors.Is(err, sql.ErrNoRows) {
		return f, nil
	}
	if err != nil {
		return f, err
	}
	return f, json.Unmarshal(dados, &f.Respostas)
}

func canal(ctx context.Context, db consulta, academia, aluno, autor int64) (int64, error) {
	var id int64
	err := db.QueryRowContext(ctx, `SELECT conversa_id FROM triagem_canais
 WHERE academia_id=$1 AND aluno_id=$2 AND responsavel_id=$3 ORDER BY ultima_entrada DESC NULLS LAST LIMIT 1`, academia, aluno, autor).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, nil
	}
	return id, err
}

func Disponivel(ctx context.Context, db *sql.DB, academia, aluno, autor int64) (bool, error) {
	id, err := canal(ctx, db, academia, aluno, autor)
	return id != 0, err
}

func AplicativoDisponivel(ctx context.Context, db *sql.DB, academia, aluno int64) (bool, error) {
	var ativo bool
	err := db.QueryRowContext(ctx, `SELECT EXISTS (
		SELECT 1 FROM alunos a
		JOIN vinculos v ON v.academia_id=a.academia_id AND v.usuario_id=a.usuario_id AND v.ativo
		JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id
		WHERE a.academia_id=$1 AND a.id=$2 AND a.status='ativo' AND p.papel='aluno'
	)`, academia, aluno).Scan(&ativo)
	return ativo, err
}

func Iniciar(ctx context.Context, db *sql.DB, academia, aluno, autor, versao int64, modo string, personalizar bool) (string, error) {
	idade, err := Idade(ctx, db, academia, aluno)
	if err != nil {
		return "", err
	}
	var token string
	var hash []byte
	var conversa, envio any
	if idade < 18 && modo != "presencial" {
		return "", ErrEntrada
	}
	switch modo {
	case "app":
		ativo, err := AplicativoDisponivel(ctx, db, academia, aluno)
		if err != nil {
			return "", err
		}
		if !ativo {
			return "", ErrEntrada
		}
	case "link":
		var chave [32]byte
		rand.Read(chave[:])
		token = base64.RawURLEncoding.EncodeToString(chave[:])
		digest := sha256.Sum256([]byte(token))
		hash = digest[:]
	case "whatsapp":
		id, err := canal(ctx, db, academia, aluno, autor)
		if err != nil {
			return "", err
		}
		if id == 0 {
			return "", ErrCanal
		}
		conversa, envio = id, "pendente"
	case "presencial":
	default:
		return "", ErrEntrada
	}
	var n int64
	err = db.QueryRowContext(ctx, `INSERT INTO triagens_treino(academia_id,aluno_id,autor_id,versao,modo,estado,idade,token_hash,conversa_id,envio,expira_em,respostas)
 SELECT $1,$2,$3,1,$5,'aberta',$6,$7,$8,$9,now()+interval '48 hours',CASE WHEN $10::boolean THEN '{"roteiro":"solicitado"}'::jsonb ELSE '{}'::jsonb END
 WHERE $4::bigint=0 OR EXISTS (SELECT 1 FROM triagens_treino WHERE academia_id=$1 AND aluno_id=$2 AND versao=$4)
 ON CONFLICT (academia_id,aluno_id) DO UPDATE SET autor_id=$3,versao=triagens_treino.versao+1,modo=$5,idade=$6,estado='aberta',
 token_hash=$7,conversa_id=$8,envio=$9,respostas=excluded.respostas,treino_id=NULL,iniciada_em=now(),atualizada_em=now(),consentida_em=NULL,expira_em=excluded.expira_em
 WHERE triagens_treino.versao=$4 AND (triagens_treino.estado<>'aberta' OR triagens_treino.expira_em<=now()) RETURNING versao`,
		academia, aluno, autor, versao, modo, idade, hash, conversa, envio, personalizar).Scan(&n)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrVersao
	}
	return token, err
}

func DoLink(ctx context.Context, db *sql.DB, token string) (Ficha, error) {
	if len(token) != 43 {
		return Ficha{}, sql.ErrNoRows
	}
	h := sha256.Sum256([]byte(token))
	var academia, aluno, versao int64
	err := db.QueryRowContext(ctx, `SELECT academia_id,aluno_id,versao FROM triagens_treino WHERE token_hash=$1 AND expira_em>now()`, h[:]).Scan(&academia, &aluno, &versao)
	if err != nil {
		return Ficha{}, err
	}
	if _, err = Idade(ctx, db, academia, aluno); err != nil {
		return Ficha{}, err
	}
	f, err := Buscar(ctx, db, academia, aluno)
	if err != nil {
		return f, err
	}
	if f.Versao != versao || f.Estado != "aberta" || f.Modo != "link" {
		return Ficha{}, sql.ErrNoRows
	}
	return f, nil
}

type executor interface {
	ExecContext(context.Context, string, ...any) (sql.Result, error)
}

func (f *Ficha) Responder(ctx context.Context, db executor, pergunta, valor string, mapa Selecao) error {
	p := f.Proxima()
	if p == nil || p.ID != pergunta {
		return ErrVersao
	}
	for _, op := range p.Opcoes {
		if op.Valor != valor {
			continue
		}
		if err := f.registrarMapa(p.ID, valor, mapa); err != nil {
			return err
		}
		if p.ID == "consentimento" && valor == "nao" {
			f.Estado = "recusada"
			f.Respostas = map[string]string{}
		}
		if f.Estado == "aberta" && f.Proxima() == nil {
			f.Estado = "concluida"
		}
		return f.salvar(ctx, db)
	}
	return ErrEntrada
}

func (f *Ficha) Cancelar(ctx context.Context, db executor) error {
	f.Estado = "cancelada"
	f.Respostas = map[string]string{}
	return f.salvar(ctx, db)
}

func (f *Ficha) salvar(ctx context.Context, db executor) error {
	dados, err := json.Marshal(f.Respostas)
	if err != nil {
		return err
	}
	res, err := db.ExecContext(ctx, `UPDATE triagens_treino SET versao=versao+1,estado=$4,respostas=$5,
 token_hash=CASE WHEN $4='aberta' THEN token_hash END,atualizada_em=now(),
 consentida_em=CASE WHEN $4='cancelada' THEN NULL WHEN $4<>'recusada' THEN coalesce(consentida_em,now()) END,
 envio=CASE WHEN modo='whatsapp' AND $4<>'cancelada' THEN 'pendente' END
 WHERE academia_id=$1 AND aluno_id=$2 AND versao=$3 AND estado='aberta' AND expira_em>now()`, f.Academia, f.Aluno, f.Versao, f.Estado, dados)
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if n != 1 {
		return ErrVersao
	}
	f.Versao++
	return nil
}
