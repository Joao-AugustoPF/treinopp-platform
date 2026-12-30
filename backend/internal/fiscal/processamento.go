package fiscal

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"strings"
	"time"

	"treinopp/backend/internal/nacional"
)

const maxTentativas = 8

type trabalho struct {
	cliente                *nacional.Cliente
	id, academia, execucao int64
	dps                    nacional.DPS
	xmlAutorizado          []byte
	consultar              bool
	corrigir               bool
	somenteConsultar       bool
}

func reservar(ctx context.Context, tx *sql.Tx, p nacional.Perfil) (int64, int, error) {
	serie, err := strconv.Atoi(p.Serie)
	if err != nil {
		return 0, 0, err
	}
	var numero int64
	err = tx.QueryRowContext(ctx, `INSERT INTO fiscal_sequencias (documento,ambiente,serie,ultimo)
        VALUES ($1,$2,$3,$4)
        ON CONFLICT (documento,ambiente,serie) DO UPDATE
        SET ultimo=greatest(fiscal_sequencias.ultimo+1,excluded.ultimo)
        WHERE fiscal_sequencias.ultimo < 999999999999999
        RETURNING ultimo`, p.Documento, p.Ambiente, serie, p.PrimeiroNumero).Scan(&numero)
	return numero, serie, err
}

func registrarEstado(ctx context.Context, tx *sql.Tx, id int64, situacao, motivo string) error {
	_, err := tx.ExecContext(ctx, `UPDATE fiscal_notas SET situacao=$2,motivo=$3,
        reserva_ate=NULL, executar_apos=clock_timestamp() WHERE id=$1`, id, situacao, motivo)
	return err
}

// A reserva e a assinatura são persistidas antes de qualquer chamada à SEFIN.
func assumir(ctx context.Context, db *sql.DB, c *nacional.Cliente, academia, id int64, manual bool) (*trabalho, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	var t trabalho
	var situacao, nome, cpf, descricao, fuso string
	var valor, tentativas int64
	var estornado, ocupado, agendado bool
	var documento, ambiente, idDPS sql.NullString
	var serie sql.NullInt64
	var xml []byte
	err = tx.QueryRowContext(ctx, `SELECT n.academia_id,n.situacao,n.documento,n.ambiente,n.serie,
        n.id_dps,n.xml_assinado,n.tentativas,coalesce(n.reserva_ate>clock_timestamp(),false),
        n.executar_apos>clock_timestamp(),p.estornado_em IS NOT NULL,
        a.nome,coalesce(a.cpf,''),n.valor_centavos,n.descricao,g.fuso
        FROM fiscal_notas n JOIN pagamentos p ON p.academia_id=n.academia_id AND p.id=n.pagamento_id
        JOIN alunos a ON a.academia_id=n.academia_id AND a.id=n.aluno_id JOIN academias g ON g.id=n.academia_id
        WHERE n.id=$1 AND ($2::bigint=0 OR n.academia_id=$2) FOR UPDATE OF n`, id, academia).
		Scan(&t.academia, &situacao, &documento, &ambiente, &serie, &idDPS, &xml, &tentativas, &ocupado,
			&agendado, &estornado, &nome, &cpf, &valor, &descricao, &fuso)
	if err != nil {
		return nil, err
	}
	if situacao == "emitida" || situacao == "bloqueada" || ocupado ||
		(!manual && (agendado || tentativas >= maxTentativas && situacao != "enviando" || situacao == "rejeitada" || situacao == "dados_pendentes")) {
		return nil, nil
	}
	// Uma emissão possivelmente aceita precisa ser consultada mesmo após estorno.
	consultar := idDPS.Valid
	if estornado && !consultar {
		if err = registrarEstado(ctx, tx, id, "bloqueada", "estorno"); err != nil {
			return nil, err
		}
		return nil, tx.Commit()
	}
	t.cliente, _, err = emissorDoEspaco(ctx, tx, c, t.academia)
	if err != nil && !errors.Is(err, nacional.ErrConfiguracao) {
		return nil, err
	}
	p, disponivel := t.cliente.Perfil(t.academia)
	if !disponivel || !perfilVinculado(p, documento, ambiente, serie) {
		estado := "dados_pendentes"
		if consultar && situacao != "rejeitada" && situacao != "dados_pendentes" {
			estado = "incerta"
		}
		if err = registrarEstado(ctx, tx, id, estado, "emissor"); err != nil {
			return nil, err
		}
		return nil, tx.Commit()
	}
	if !idDPS.Valid {
		if !dadosValidos(nome, cpf) {
			if err = registrarEstado(ctx, tx, id, "dados_pendentes", "dados"); err != nil {
				return nil, err
			}
			return nil, tx.Commit()
		}
		numero, _, err := reservar(ctx, tx, p)
		if err != nil {
			return nil, err
		}
		local, err := time.LoadLocation(fuso)
		if err != nil {
			return nil, err
		}
		agora := time.Now().In(local)
		dps, err := t.cliente.Preparar(t.academia, nacional.Dados{Numero: numero, Emissao: agora,
			Competencia: agora.Format("2006-01-02"), ValorCentavos: valor, Nome: nome, CPF: cpf, Descricao: descricao})
		if err != nil {
			motivo := "emissor"
			if errors.Is(err, nacional.ErrDados) {
				motivo = "dados"
			}
			if err = registrarEstado(ctx, tx, id, "dados_pendentes", motivo); err != nil {
				return nil, err
			}
			return nil, tx.Commit()
		}
		_, err = tx.ExecContext(ctx, `UPDATE fiscal_notas SET numero=$2,
            id_dps=$3,xml_assinado=$4,emissao_em=$5 WHERE id=$1`, id, numero, dps.ID, dps.XML, agora.Format(time.RFC3339))
		if err != nil {
			return nil, err
		}
		t.dps = dps
	} else {
		t.dps = nacional.DPS{ID: idDPS.String, XML: xml}
	}
	t.id = id
	t.consultar = consultar
	t.corrigir = consultar && manual && (situacao == "rejeitada" || situacao == "dados_pendentes")
	t.somenteConsultar = !manual && tentativas >= maxTentativas
	err = tx.QueryRowContext(ctx, `UPDATE fiscal_notas SET situacao='enviando',motivo='',
        execucao=execucao+1,tentativas=tentativas+CASE WHEN $2 THEN 0 ELSE 1 END,
        reserva_ate=clock_timestamp()+interval '2 minutes'
        WHERE id=$1 RETURNING execucao`, id, t.somenteConsultar).Scan(&t.execucao)
	if err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	return &t, nil
}

func dadosValidos(nome, cpf string) bool {
	if len(cpf) != 11 {
		return false
	}
	for _, r := range cpf {
		if r < '0' || r > '9' {
			return false
		}
	}
	return strings.TrimSpace(nome) != ""
}

// A transação do estorno nunca aguarda uma requisição à SEFIN.
func podeEnviar(ctx context.Context, db *sql.DB, t *trabalho) (bool, error) {
	var permitido bool
	err := db.QueryRowContext(ctx, `SELECT p.estornado_em IS NULL FROM fiscal_notas n
        JOIN pagamentos p ON p.academia_id=n.academia_id AND p.id=n.pagamento_id
        WHERE n.id=$1 AND n.execucao=$2 AND n.situacao='enviando'`, t.id, t.execucao).Scan(&permitido)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	return permitido, err
}

// Somente uma rejeição confirmada e uma consulta sem resultado permitem corrigir a DPS.
func corrigirDPS(ctx context.Context, db *sql.DB, c *nacional.Cliente, t *trabalho) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var nome, cpf, descricao, emissao string
	var numero, valor int64
	err = tx.QueryRowContext(ctx, `SELECT a.nome,coalesce(a.cpf,''),n.descricao,n.emissao_em,n.numero,n.valor_centavos
        FROM fiscal_notas n JOIN alunos a ON a.academia_id=n.academia_id AND a.id=n.aluno_id
        JOIN pagamentos p ON p.academia_id=n.academia_id AND p.id=n.pagamento_id
        WHERE n.id=$1 AND n.execucao=$2 AND n.situacao='enviando' AND p.estornado_em IS NULL
        FOR UPDATE OF n`, t.id, t.execucao).Scan(&nome, &cpf, &descricao, &emissao, &numero, &valor)
	if err != nil {
		return err
	}
	if !dadosValidos(nome, cpf) {
		return nacional.ErrDados
	}
	agora, err := time.Parse(time.RFC3339, emissao)
	if err != nil {
		return err
	}
	dps, err := c.Preparar(t.academia, nacional.Dados{Numero: numero, Emissao: agora,
		Competencia: agora.Format("2006-01-02"), ValorCentavos: valor, Nome: nome, CPF: cpf, Descricao: descricao})
	if err != nil {
		return err
	}
	if dps.ID != t.dps.ID {
		return nacional.ErrConfiguracao
	}
	_, err = tx.ExecContext(ctx, "UPDATE fiscal_notas SET xml_assinado=$3 WHERE id=$1 AND execucao=$2", t.id, t.execucao, dps.XML)
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	t.dps = dps
	return nil
}

func concluir(ctx context.Context, db *sql.DB, t *trabalho, situacao, motivo, chave string) error {
	// O número da execução impede uma resposta antiga de sobrescrever uma retomada.
	_, err := db.ExecContext(ctx, `UPDATE fiscal_notas n SET
        situacao=CASE WHEN $3 IN ('rejeitada','bloqueada','dados_pendentes') AND p.estornado_em IS NOT NULL THEN 'bloqueada' ELSE $3 END,
        motivo=CASE WHEN $3 IN ('rejeitada','bloqueada','dados_pendentes') AND p.estornado_em IS NOT NULL THEN 'estorno'
                    WHEN $3='incerta' AND n.tentativas >= $6 THEN 'limite' ELSE $4 END,
        xml_autorizado=$7,chave=nullif($5,''),precisa_revisao=CASE WHEN $3 IN ('rejeitada','bloqueada','dados_pendentes') THEN false
                    WHEN $3 IN ('emitida','incerta') AND p.estornado_em IS NOT NULL
                    THEN true ELSE n.precisa_revisao END,
        reserva_ate=NULL, executar_apos=clock_timestamp()+make_interval(secs => least(3600,30*power(2,least(n.tentativas,7)))::integer)
        FROM pagamentos p WHERE n.id=$1 AND n.execucao=$2 AND n.situacao='enviando'
        AND p.academia_id=n.academia_id AND p.id=n.pagamento_id`, t.id, t.execucao, situacao, motivo, chave, maxTentativas, t.xmlAutorizado)
	return err
}

func executar(ctx context.Context, db *sql.DB, t *trabalho) error {
	c := t.cliente
	if t.consultar {
		resultado, err := c.Consultar(ctx, t.academia, t.dps.ID)
		if err == nil {
			t.xmlAutorizado = resultado.XML
			return concluir(ctx, db, t, "emitida", "", resultado.Chave)
		}
		if !errors.Is(err, nacional.ErrNaoEncontrada) {
			return concluir(ctx, db, t, "incerta", "indisponivel", "")
		}
	}
	permitido, err := podeEnviar(ctx, db, t)
	if err != nil {
		return err
	}
	if !permitido {
		return concluir(ctx, db, t, "bloqueada", "estorno", "")
	}
	if t.somenteConsultar {
		return concluir(ctx, db, t, "incerta", "limite", "")
	}
	if t.corrigir {
		if err = corrigirDPS(ctx, db, c, t); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return concluir(ctx, db, t, "bloqueada", "estorno", "")
			}
			if errors.Is(err, nacional.ErrDados) {
				return concluir(ctx, db, t, "dados_pendentes", "dados", "")
			}
			if errors.Is(err, nacional.ErrConfiguracao) {
				return concluir(ctx, db, t, "incerta", "emissor", "")
			}
			return err
		}
		permitido, err = podeEnviar(ctx, db, t)
		if err != nil {
			return err
		}
		if !permitido {
			return concluir(ctx, db, t, "bloqueada", "estorno", "")
		}
	}
	resultado, err := c.Emitir(ctx, t.academia, t.dps)
	switch {
	case err == nil:
		t.xmlAutorizado = resultado.XML
		return concluir(ctx, db, t, "emitida", "", resultado.Chave)
	case errors.Is(err, nacional.ErrRejeitada):
		return concluir(ctx, db, t, "rejeitada", "rejeicao", "")
	default:
		return concluir(ctx, db, t, "incerta", "indisponivel", "")
	}
}

// Processar percorre um lote finito. Consultas concorrentes são protegidas pela reserva.
func Processar(ctx context.Context, db *sql.DB, c *nacional.Cliente, limite int) (int, error) {
	if limite < 1 || limite > 1000 {
		return 0, errors.New("limite fiscal inválido")
	}
	rows, err := db.QueryContext(ctx, `SELECT id FROM fiscal_notas WHERE
        (situacao='pendente' OR situacao='incerta' OR situacao='enviando')
        AND motivo<>'emissor' AND (tentativas<$1 OR situacao='enviando') AND executar_apos<=clock_timestamp()
        AND (reserva_ate IS NULL OR reserva_ate<=clock_timestamp())
        ORDER BY executar_apos,id LIMIT $2`, maxTentativas, limite)
	if err != nil {
		return 0, err
	}
	ids := []int64{}
	for rows.Next() {
		var id int64
		if err = rows.Scan(&id); err != nil {
			rows.Close()
			return 0, err
		}
		ids = append(ids, id)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return 0, err
	}
	feitos := 0
	for _, id := range ids {
		t, err := assumir(ctx, db, c, 0, id, false)
		if err != nil {
			return feitos, err
		}
		if t == nil {
			continue
		}
		if err = executar(ctx, db, t); err != nil {
			return feitos, err
		}
		feitos++
	}
	return feitos, nil
}
