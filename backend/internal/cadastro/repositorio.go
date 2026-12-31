package cadastro

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"treinopp/backend/internal/arquivos"
)

var (
	errNaoEncontrado = errors.New("recurso não encontrado")
	errConflito      = errors.New("conflito de cadastro")
	errSemLiberacao  = errors.New("criação de espaço não liberada")
)

type Academia struct {
	ID   int64  `json:"id"`
	Tipo string `json:"tipo"`
	dadosAcademia
	CapaID       *int64    `json:"capaId,omitempty"`
	CriadoEm     time.Time `json:"criadoEm"`
	AtualizadoEm time.Time `json:"atualizadoEm"`
}

type Aluno struct {
	ID int64 `json:"id"`
	dadosAluno
	FotoID       *int64    `json:"fotoId,omitempty"`
	CriadoEm     time.Time `json:"criadoEm"`
	AtualizadoEm time.Time `json:"atualizadoEm"`
	usuarioID    sql.NullInt64
}

type ListaAlunos struct {
	Items []Aluno `json:"items"`
	Total int64   `json:"total"`
}

type repositorio struct{ db *sql.DB }

type scanner interface{ Scan(...any) error }

const colAcademia = `id,nome,fuso,COALESCE(telefone,''),endereco,latitude,longitude,criado_em,atualizado_em,tipo,capa_id`
const colAluno = `id,nome,email,telefone,data_nascimento,COALESCE(cpf,''),endereco,treinador_id,status,max_reservas,criado_em,atualizado_em,usuario_id,foto_id`

func lerAcademia(row scanner) (Academia, error) {
	var a Academia
	var endereco []byte
	err := row.Scan(&a.ID, &a.Nome, &a.Fuso, &a.Telefone, &endereco, &a.Latitude, &a.Longitude, &a.CriadoEm, &a.AtualizadoEm, &a.Tipo, &a.CapaID)
	if errors.Is(err, sql.ErrNoRows) {
		return a, errNaoEncontrado
	}
	if err != nil {
		return a, err
	}
	a.Endereco, err = LerEndereco(endereco)
	a.CriadoEm, a.AtualizadoEm = a.CriadoEm.UTC(), a.AtualizadoEm.UTC()
	return a, err
}

func (p repositorio) criarAcademia(ctx context.Context, usuario int64, d novaAcademia) (Academia, error) {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return Academia{}, err
	}
	defer tx.Rollback()
	a, err := criarComLiberacao(ctx, tx, usuario, d)
	if err != nil {
		return Academia{}, err
	}
	return a, tx.Commit()
}

func criarComLiberacao(ctx context.Context, tx *sql.Tx, usuario int64, d novaAcademia) (Academia, error) {
	var liberacao int64
	err := tx.QueryRowContext(ctx, `SELECT id FROM liberacoes_espacos
		WHERE usuario_id=$1 AND tipo=$2 AND academia_id IS NULL AND revogada_em IS NULL
		FOR UPDATE`, usuario, d.Tipo).Scan(&liberacao)
	if errors.Is(err, sql.ErrNoRows) {
		return Academia{}, errSemLiberacao
	}
	if err != nil {
		return Academia{}, err
	}
	a, err := lerAcademia(tx.QueryRowContext(ctx, `INSERT INTO academias (nome,fuso,telefone,endereco,latitude,longitude,tipo)
		VALUES ($1,$2,NULLIF($3,''),$4::jsonb,$5,$6,$7) RETURNING `+colAcademia,
		d.Nome, d.Fuso, d.Telefone, EnderecoSQL(d.Endereco), d.Latitude, d.Longitude, d.Tipo))
	if err != nil {
		return a, err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO vinculos (academia_id,usuario_id,ativo) VALUES ($1,$2,true)`, a.ID, usuario); err != nil {
		return a, err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel) VALUES ($1,$2,'admin')`, a.ID, usuario); err != nil {
		return a, err
	}
	if d.Tipo == "personal" {
		var treinador int64
		err = tx.QueryRowContext(ctx, `INSERT INTO treinadores (academia_id,usuario_id,nome,email,status)
			VALUES ($1,$2,$3,$4,'ativo') RETURNING id`, a.ID, usuario, d.Nome, d.EmailProfissional).Scan(&treinador)
		if err != nil {
			return a, err
		}
		if _, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel) VALUES ($1,$2,'treinador')`, a.ID, usuario); err != nil {
			return a, err
		}
		if _, err = tx.ExecContext(ctx, `UPDATE academias SET titular_treinador_id=$2 WHERE id=$1`, a.ID, treinador); err != nil {
			return a, err
		}
	}
	if _, err = tx.ExecContext(ctx, "SELECT instalar_exercicios($1)", a.ID); err != nil {
		return Academia{}, err
	}
	if _, err = tx.ExecContext(ctx, "UPDATE liberacoes_espacos SET academia_id=$1 WHERE id=$2", a.ID, liberacao); err != nil {
		return Academia{}, err
	}
	return a, nil
}

func (p repositorio) buscarAcademia(ctx context.Context, id int64) (Academia, error) {
	return lerAcademia(p.db.QueryRowContext(ctx, `SELECT `+colAcademia+` FROM academias WHERE id=$1`, id))
}

func (p repositorio) salvarCapa(ctx context.Context, academia, usuario int64, anterior, nova *int64) error {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var atual sql.NullInt64
	if err = tx.QueryRowContext(ctx, "SELECT capa_id FROM academias WHERE id=$1 FOR NO KEY UPDATE", academia).Scan(&atual); err != nil {
		return err
	}
	if atual.Valid != (anterior != nil) || (anterior != nil && atual.Int64 != *anterior) {
		if (nova == nil && !atual.Valid) || (nova != nil && atual.Int64 == *nova) {
			return nil
		}
		return errConflito
	}
	if nova != nil {
		err = arquivos.ValidarCapa(ctx, tx, academia, usuario, *nova)
		if errors.Is(err, sql.ErrNoRows) {
			return errNaoEncontrado
		}
		if err != nil {
			return err
		}
	}
	if _, err = tx.ExecContext(ctx, "UPDATE academias SET capa_id=$2, atualizado_em=clock_timestamp() WHERE id=$1", academia, nova); err != nil {
		return err
	}
	return tx.Commit()
}

func (p repositorio) atualizarAcademia(ctx context.Context, id int64, d dadosAcademia) error {
	result, err := p.db.ExecContext(ctx, `UPDATE academias SET nome=$2,fuso=$3,telefone=NULLIF($4,''),
		endereco=$5::jsonb,latitude=$6,longitude=$7,atualizado_em=clock_timestamp() WHERE id=$1`,
		id, d.Nome, d.Fuso, d.Telefone, EnderecoSQL(d.Endereco), d.Latitude, d.Longitude)
	return verificarAlteracao(result, err)
}

func lerAluno(row scanner) (Aluno, error) {
	var a Aluno
	var nascimento time.Time
	var endereco []byte
	err := row.Scan(&a.ID, &a.Nome, &a.Email, &a.Telefone, &nascimento, &a.CPF, &endereco, &a.TreinadorID, &a.Status, &a.MaxReservas, &a.CriadoEm, &a.AtualizadoEm, &a.usuarioID, &a.FotoID)
	if errors.Is(err, sql.ErrNoRows) {
		return a, errNaoEncontrado
	}
	if err != nil {
		return a, err
	}
	a.DataNascimento = nascimento.Format("2006-01-02")
	a.Endereco, err = LerEndereco(endereco)
	a.CriadoEm, a.AtualizadoEm = a.CriadoEm.UTC(), a.AtualizadoEm.UTC()
	return a, err
}

func verificarAlteracao(result sql.Result, err error) error {
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return errNaoEncontrado
	}
	return nil
}

func bloquearTreinador(ctx context.Context, tx *sql.Tx, academia int64, treinador *int64) error {
	if treinador == nil {
		return nil
	}
	var status string
	err := tx.QueryRowContext(ctx, `SELECT status FROM treinadores WHERE academia_id=$1 AND id=$2 FOR SHARE`, academia, *treinador).Scan(&status)
	if errors.Is(err, sql.ErrNoRows) {
		return errNaoEncontrado
	}
	if err == nil && status == "inativo" {
		return errConflito
	}
	return err
}

func validarFotoAluno(ctx context.Context, tx *sql.Tx, academia, usuario int64, foto alteracaoFoto) error {
	if foto.id == nil {
		return nil
	}
	err := arquivos.ValidarFotoCadastro(ctx, tx, academia, usuario, *foto.id)
	if errors.Is(err, sql.ErrNoRows) {
		return errNaoEncontrado
	}
	return err
}

func (p repositorio) criarAluno(ctx context.Context, academia, usuario int64, d dadosAluno, foto alteracaoFoto) (Aluno, error) {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return Aluno{}, err
	}
	defer tx.Rollback()
	if err = validarFotoAluno(ctx, tx, academia, usuario, foto); err != nil {
		return Aluno{}, err
	}
	if d.TreinadorID == nil {
		var titular int64
		err = tx.QueryRowContext(ctx, `SELECT t.id FROM academias a
			JOIN treinadores t ON t.academia_id=a.id AND t.id=a.titular_treinador_id AND t.status='ativo'
			JOIN vinculos v ON v.academia_id=a.id AND v.usuario_id=t.usuario_id AND v.ativo
			JOIN papeis_do_vinculo p ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id AND p.papel='treinador'
			WHERE a.id=$1 AND a.tipo='personal' FOR SHARE OF a,t,v,p`, academia).Scan(&titular)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return Aluno{}, err
		}
		if err == nil {
			d.TreinadorID = &titular
		}
	}
	if err = bloquearTreinador(ctx, tx, academia, d.TreinadorID); err != nil {
		return Aluno{}, err
	}
	a, err := lerAluno(tx.QueryRowContext(ctx, `INSERT INTO alunos
		(academia_id,nome,email,telefone,data_nascimento,cpf,endereco,treinador_id,status,max_reservas,foto_id)
		VALUES ($1,$2,$3,$4,$5::date,NULLIF($6,''),$7::jsonb,$8,$9,$10,$11)
		ON CONFLICT (academia_id,lower(email)) DO NOTHING RETURNING `+colAluno,
		academia, d.Nome, d.Email, d.Telefone, d.DataNascimento, d.CPF, EnderecoSQL(d.Endereco), d.TreinadorID, d.Status, d.MaxReservas, foto.id))
	if errors.Is(err, errNaoEncontrado) {
		return Aluno{}, errConflito
	}
	if err != nil {
		return a, err
	}
	return a, tx.Commit()
}

func (p repositorio) buscarAluno(ctx context.Context, academia, id int64) (Aluno, error) {
	return lerAluno(p.db.QueryRowContext(ctx, `SELECT `+colAluno+` FROM alunos WHERE academia_id=$1 AND id=$2`, academia, id))
}

func (p repositorio) atualizarAluno(ctx context.Context, academia, id, usuario int64, d dadosAluno, foto alteracaoFoto) error {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = validarFotoAluno(ctx, tx, academia, usuario, foto); err != nil {
		return err
	}
	if err = bloquearTreinador(ctx, tx, academia, d.TreinadorID); err != nil {
		return err
	}
	result, err := tx.ExecContext(ctx, `UPDATE alunos SET nome=$3,email=$4,telefone=$5,data_nascimento=$6::date,
		cpf=NULLIF($7,''),endereco=$8::jsonb,treinador_id=$9,status=$10,max_reservas=$11,
        foto_id=CASE WHEN $12 THEN $13::bigint ELSE foto_id END,atualizado_em=clock_timestamp()
		WHERE academia_id=$1 AND id=$2`, academia, id, d.Nome, d.Email, d.Telefone, d.DataNascimento, d.CPF, EnderecoSQL(d.Endereco), d.TreinadorID, d.Status, d.MaxReservas, foto.informada, foto.id)
	if err = verificarAlteracao(result, err); err != nil {
		return err
	}
	if d.Status == "inativo" || d.Status == "bloqueado" {
		if _, err = tx.ExecContext(ctx, `UPDATE convites_alunos SET revogado_em=clock_timestamp()
			WHERE academia_id=$1 AND aluno_id=$2 AND usado_em IS NULL AND revogado_em IS NULL`, academia, id); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (p repositorio) inativarAluno(ctx context.Context, academia, id int64) error {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	result, err := tx.ExecContext(ctx, `UPDATE alunos SET status='inativo',atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, id)
	if err = verificarAlteracao(result, err); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE convites_alunos SET revogado_em=clock_timestamp()
		WHERE academia_id=$1 AND aluno_id=$2 AND usado_em IS NULL AND revogado_em IS NULL`, academia, id); err != nil {
		return err
	}
	return tx.Commit()
}

type ordemAluno struct {
	campo       string
	decrescente bool
}

// Valores do cliente nunca são incorporados ao SQL. O id desempata entre páginas.
var colunasAluno = map[string]string{
	"nome":        "nome",
	"status":      "status",
	"telefone":    "telefone",
	"maxReservas": "max_reservas",
	"criadoEm":    "criado_em",
}

func (o ordemAluno) sql() string {
	coluna := colunasAluno[o.campo]
	if coluna == "" {
		coluna = "nome"
	}
	if o.decrescente {
		return coluna + " DESC, id DESC"
	}
	return coluna + " ASC, id ASC"
}

type filtroAlunos struct {
	busca, status string
	treinadorID   int64
	ordem         ordemAluno
	page, size    int
}

func (p repositorio) listarAlunos(ctx context.Context, academia int64, f filtroAlunos) (ListaAlunos, error) {
	lista := ListaAlunos{Items: make([]Aluno, 0, f.size)}
	tx, err := p.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		return lista, err
	}
	defer tx.Rollback()
	const filtro = ` FROM alunos WHERE academia_id=$1 AND ($3='' OR status=$3) AND ($4::bigint=0 OR treinador_id=$4)
		AND (strpos(lower(nome),lower($2::text))>0 OR strpos(lower(email),lower($2::text))>0)`
	if err = tx.QueryRowContext(ctx, `SELECT count(*)`+filtro, academia, f.busca, f.status, f.treinadorID).Scan(&lista.Total); err != nil {
		return lista, err
	}
	rows, err := tx.QueryContext(ctx, `SELECT `+colAluno+filtro+` ORDER BY `+f.ordem.sql()+` LIMIT $5 OFFSET $6`,
		academia, f.busca, f.status, f.treinadorID, f.size, int64(f.page)*int64(f.size))
	if err != nil {
		return lista, err
	}
	for rows.Next() {
		a, e := lerAluno(rows)
		if e != nil {
			rows.Close()
			return lista, e
		}
		lista.Items = append(lista.Items, a)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return lista, err
	}
	return lista, tx.Commit()
}

func (p repositorio) emitirConvite(ctx context.Context, academia, aluno int64) (string, error) {
	token, resumo, err := gerarToken()
	if err != nil {
		return "", err
	}
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	var usuario sql.NullInt64
	var status string
	err = tx.QueryRowContext(ctx, `SELECT usuario_id,status FROM alunos WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, aluno).Scan(&usuario, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return "", errNaoEncontrado
	}
	if err != nil {
		return "", err
	}
	if usuario.Valid || status == "inativo" || status == "bloqueado" {
		return "", errConflito
	}
	if _, err = tx.ExecContext(ctx, `UPDATE convites_alunos SET revogado_em=clock_timestamp()
		WHERE academia_id=$1 AND aluno_id=$2 AND usado_em IS NULL AND revogado_em IS NULL`, academia, aluno); err != nil {
		return "", err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO convites_alunos (academia_id,aluno_id,resumo,expira_em)
		VALUES ($1,$2,$3,clock_timestamp()+interval '1 hour')`, academia, aluno, resumo); err != nil {
		return "", err
	}
	if err = tx.Commit(); err != nil {
		return "", err
	}
	return token, nil
}

func (p repositorio) aceitarConvite(ctx context.Context, token string, usuario int64) error {
	tx, err := p.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	resumo := resumirToken(token)
	var academia, aluno int64
	err = tx.QueryRowContext(ctx, `SELECT academia_id,aluno_id FROM convites_alunos WHERE resumo=$1`, resumo).Scan(&academia, &aluno)
	if errors.Is(err, sql.ErrNoRows) {
		return errNaoEncontrado
	}
	if err != nil {
		return err
	}
	var dono sql.NullInt64
	var status string
	err = tx.QueryRowContext(ctx, `SELECT usuario_id,status FROM alunos WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, aluno).Scan(&dono, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return errNaoEncontrado
	}
	if err != nil {
		return err
	}
	if dono.Valid || status == "inativo" || status == "bloqueado" {
		return errConflito
	}
	var convite int64
	err = tx.QueryRowContext(ctx, `UPDATE convites_alunos SET usado_em=clock_timestamp()
		WHERE resumo=$1 AND usado_em IS NULL AND revogado_em IS NULL AND expira_em>clock_timestamp() RETURNING id`, resumo).Scan(&convite)
	if errors.Is(err, sql.ErrNoRows) {
		return errConflito
	}
	if err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO vinculos (academia_id,usuario_id,ativo) VALUES ($1,$2,true)
		ON CONFLICT (academia_id,usuario_id) DO NOTHING`, academia, usuario); err != nil {
		return err
	}
	var ativo bool
	err = tx.QueryRowContext(ctx, `SELECT ativo FROM vinculos WHERE academia_id=$1 AND usuario_id=$2 FOR UPDATE`, academia, usuario).Scan(&ativo)
	if err != nil {
		return err
	}
	if !ativo {
		return errConflito
	}
	var associado bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM alunos WHERE academia_id=$1 AND usuario_id=$2)`, academia, usuario).Scan(&associado)
	if err != nil {
		return err
	}
	if associado {
		return errConflito
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO papeis_do_vinculo (academia_id,usuario_id,papel)
		VALUES ($1,$2,'aluno') ON CONFLICT DO NOTHING`, academia, usuario); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE alunos SET usuario_id=$3,atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, aluno, usuario); err != nil {
		return err
	}
	return tx.Commit()
}
