package mercadopago

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strconv"
	"time"
)

type recursoID string

func (id *recursoID) UnmarshalJSON(b []byte) error {
	var s string
	if len(b) > 0 && b[0] == '"' {
		if err := json.Unmarshal(b, &s); err != nil {
			return err
		}
	} else {
		s = string(b)
	}
	if !idRecurso(s) {
		return errDados
	}
	*id = recursoID(s)
	return nil
}

func (s *Service) sincronizarPreapproval(ctx context.Context, db *sql.DB, academia int64, vendedor, token, id string) error {
	if !idRecurso(id) {
		return errDados
	}
	var p preapproval
	if err := s.chamar(ctx, "GET", "/preapproval/"+id, token, nil, &p, nil); err != nil {
		return err
	}
	if p.ID != id || p.Reference == "" {
		return errConflito
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	// A ordem de bloqueio é assinatura, recorrência e mensalidade.
	var assinatura int64
	err = tx.QueryRowContext(ctx, `SELECT s.id FROM assinaturas s JOIN mp_recorrencias r
		ON r.academia_id=s.academia_id AND r.assinatura_id=s.id
		WHERE r.academia_id=$1 AND r.vendedor_id=$2 AND r.modo=$3 AND r.referencia=$4
		FOR SHARE OF s`, academia, vendedor, s.config.Mode, p.Reference).Scan(&assinatura)
	if errors.Is(err, sql.ErrNoRows) {
		return errConflito
	}
	if err != nil {
		return err
	}
	r, err := lerRecorrencia(tx.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND assinatura_id=$2 AND vendedor_id=$3 AND modo=$4 AND referencia=$5 FOR UPDATE`,
		academia, assinatura, vendedor, s.config.Mode, p.Reference))
	if err != nil {
		return err
	}
	// A primeira leitura só descobre a referência. Releia sob a trava.
	if err = s.chamar(ctx, "GET", "/preapproval/"+id, token, nil, &p, nil); err != nil {
		return err
	}
	if p.ID != id {
		return errConflito
	}
	if _, err = s.salvarPreapproval(ctx, tx, academia, r, p); err != nil {
		return err
	}
	return tx.Commit()
}

type parcelaMP struct {
	ID          recursoID   `json:"id"`
	Preapproval string      `json:"preapproval_id"`
	Reference   string      `json:"external_reference"`
	Debit       string      `json:"debit_date"`
	Amount      json.Number `json:"transaction_amount"`
	Currency    string      `json:"currency_id"`
	Payment     struct {
		ID *identificador `json:"id"`
	} `json:"payment"`
}

func (s *Service) processarParcela(ctx context.Context, db *sql.DB, academia int64, vendedor, token, id string) error {
	if !idRecurso(id) {
		return errDados
	}
	var parcela parcelaMP
	if err := s.chamar(ctx, "GET", "/authorized_payments/"+id, token, nil, &parcela, nil); err != nil {
		return err
	}
	if string(parcela.ID) != id || !idRecurso(parcela.Preapproval) {
		return errConflito
	}
	// Confere o vendedor e a referência no recurso autenticado da pré-autorização.
	if err := s.sincronizarPreapproval(ctx, db, academia, vendedor, token, parcela.Preapproval); err != nil {
		return err
	}
	_, err := db.ExecContext(ctx, `INSERT INTO mp_recorrencia_pendencias(academia_id,recorrencia_id,parcela_externa)
		SELECT academia_id,id,$5 FROM mp_recorrencias WHERE academia_id=$1 AND vendedor_id=$2 AND modo=$3
		AND preapproval_id=$4 ON CONFLICT DO NOTHING`, academia, vendedor, s.config.Mode, parcela.Preapproval, id)
	if err != nil {
		return err
	}
	var situacao string
	if err = db.QueryRowContext(ctx, `SELECT situacao FROM mp_recorrencias
		WHERE academia_id=$1 AND vendedor_id=$2 AND modo=$3 AND preapproval_id=$4`,
		academia, vendedor, s.config.Mode, parcela.Preapproval).Scan(&situacao); err != nil {
		return err
	}
	if situacao == "pendente" {
		return errIndisponivel
	}
	if parcela.Payment.ID == nil || !numeroID(string(*parcela.Payment.ID)) {
		return errIndisponivel
	}
	var p pagamentoMP
	if err := s.chamar(ctx, "GET", "/v1/payments/"+string(*parcela.Payment.ID), token, nil, &p, nil); err != nil {
		return err
	}
	if err := s.conciliarParcela(ctx, db, academia, vendedor, parcela, p); err != nil {
		return err
	}
	_, err = db.ExecContext(ctx, `DELETE FROM mp_recorrencia_pendencias p USING mp_recorrencias r
		WHERE p.academia_id=$1 AND p.parcela_externa=$2 AND r.academia_id=p.academia_id AND r.id=p.recorrencia_id
		AND r.vendedor_id=$3 AND r.modo=$4 AND r.preapproval_id=$5`, academia, id, vendedor, s.config.Mode, parcela.Preapproval)
	return err
}

// Uma notificação payment também pode trazer estorno posterior da parcela.
func (s *Service) conciliarParcelaPorPagamento(ctx context.Context, db *sql.DB, academia int64, vendedor, token, id string, p pagamentoMP) error {
	var parcelaID string
	err := db.QueryRowContext(ctx, `SELECT parcela_externa FROM mp_recorrencia_parcelas
		WHERE academia_id=$1 AND modo=$2 AND vendedor_id=$3 AND pagamento_externo=$4`, academia, s.config.Mode, vendedor, id).Scan(&parcelaID)
	if errors.Is(err, sql.ErrNoRows) {
		return errIndisponivel
	}
	if err != nil {
		return err
	}
	var parcela parcelaMP
	if err = s.chamar(ctx, "GET", "/authorized_payments/"+parcelaID, token, nil, &parcela, nil); err != nil {
		return err
	}
	if string(parcela.ID) != parcelaID || parcela.Payment.ID == nil || string(*parcela.Payment.ID) != id {
		return errConflito
	}
	return s.conciliarParcela(ctx, db, academia, vendedor, parcela, p)
}

func (s *Service) conciliarParcela(ctx context.Context, db *sql.DB, academia int64, vendedor string, parcela parcelaMP, p pagamentoMP) error {
	debito, err := time.Parse(time.RFC3339, parcela.Debit)
	if err != nil || !idRecurso(string(parcela.ID)) || !idRecurso(parcela.Preapproval) ||
		parcela.Payment.ID == nil || !numeroID(string(*parcela.Payment.ID)) || string(p.ID) != string(*parcela.Payment.ID) {
		return errConflito
	}
	quantia, ok := centavos(parcela.Amount)
	amount, okAmount := centavos(p.Amount)
	refunded, okRefund := int64(0), true
	if p.Refunded != "" {
		refunded, okRefund = centavos(p.Refunded)
	}
	method := forma(p)
	if !ok || !okAmount || quantia != amount || parcela.Currency != "BRL" || p.Currency != "BRL" ||
		string(p.Collector) != vendedor || p.Live == nil || *p.Live != (s.config.Mode == "live") ||
		!okRefund || refunded > amount || method == "" {
		return errConflito
	}
	switch p.Status {
	case "approved", "refunded", "charged_back", "pending", "in_process", "authorized", "rejected", "cancelled":
	default:
		return errConflito
	}
	if (p.Status == "refunded" && p.Refunded != "" && refunded != amount) ||
		(refunded > 0 && p.Status != "refunded" && p.Status != "charged_back") {
		return errConflito
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var assinatura int64
	err = tx.QueryRowContext(ctx, `SELECT s.id FROM assinaturas s JOIN mp_recorrencias r
		ON r.academia_id=s.academia_id AND r.assinatura_id=s.id
		WHERE r.academia_id=$1 AND r.vendedor_id=$2 AND r.modo=$3 AND r.preapproval_id=$4
		FOR SHARE OF s`, academia, vendedor, s.config.Mode, parcela.Preapproval).Scan(&assinatura)
	if errors.Is(err, sql.ErrNoRows) {
		return errIndisponivel
	}
	if err != nil {
		return err
	}
	var rec, valor int64
	var ref, primeira, ultima, zona, inicio, fim string
	var inicioAutorizado, fimAutorizado time.Time
	err = tx.QueryRowContext(ctx, `SELECT r.id,r.valor_centavos,r.referencia,r.primeira_competencia::text,
		r.ultima_competencia::text,a.fuso,s.inicio::text,least(s.fim,coalesce(s.cancelamento_efetivo-1,s.fim))::text,
		r.inicio_em,r.fim_em
		FROM mp_recorrencias r JOIN assinaturas s ON s.academia_id=r.academia_id AND s.id=r.assinatura_id
		JOIN academias a ON a.id=r.academia_id
		WHERE r.academia_id=$1 AND r.assinatura_id=$2 AND r.vendedor_id=$3 AND r.modo=$4 AND r.preapproval_id=$5
		FOR UPDATE OF r`, academia, assinatura, vendedor, s.config.Mode, parcela.Preapproval).
		Scan(&rec, &valor, &ref, &primeira, &ultima, &zona, &inicio, &fim, &inicioAutorizado, &fimAutorizado)
	if err != nil {
		return err
	}
	// A referência da pré-autorização já foi conferida. Quando a parcela ou
	// o pagamento também trazem referência, ambos devem concordar.
	if valor != amount || (p.Reference != "" && p.Reference != ref) ||
		(parcela.Reference != "" && parcela.Reference != ref) {
		return errConflito
	}
	fuso, err := time.LoadLocation(zona)
	if err != nil {
		return errConflito
	}
	competencia := debito.In(fuso).Format("2006-01") + "-01"
	dataDebito := debito.In(fuso).Format("2006-01-02")
	if competencia < primeira || competencia > ultima || dataDebito < inicio || dataDebito > fim ||
		!debitoNoPeriodo(debito, inicioAutorizado, fimAutorizado) {
		return errConflito
	}
	var mensal int64
	// Repete as regras de vencimento da assinatura e respeita o cancelamento efetivo.
	err = tx.QueryRowContext(ctx, `INSERT INTO mensalidades(academia_id,assinatura_id,aluno_id,competencia,vencimento,valor_centavos)
		SELECT s.academia_id,s.id,s.aluno_id,$3::date,
		cal.vencimento,
		s.valor_centavos FROM assinaturas s CROSS JOIN LATERAL (SELECT CASE WHEN s.vencimentos_ajustados IS NULL THEN
		$3::date + least(extract(day FROM s.inicio)::int,extract(day FROM ($3::date+interval '1 month - 1 day'))::int) - 1
		ELSE (SELECT d FROM unnest(s.vencimentos_ajustados) d WHERE date_trunc('month',d)::date=$3::date) END AS vencimento) cal
		WHERE s.academia_id=$1 AND s.id=$2
		AND NOT EXISTS(SELECT 1 FROM pausas_matricula WHERE academia_id=$1 AND assinatura_id=$2)
		AND cal.vencimento BETWEEN s.inicio AND least(s.fim,coalesce(s.cancelamento_efetivo-1,s.fim))
		ON CONFLICT DO NOTHING RETURNING id`, academia, assinatura, competencia).Scan(&mensal)
	if errors.Is(err, sql.ErrNoRows) {
		err = tx.QueryRowContext(ctx, `SELECT id FROM mensalidades WHERE academia_id=$1 AND assinatura_id=$2
			AND competencia=$3::date FOR UPDATE`, academia, assinatura, competencia).Scan(&mensal)
		if errors.Is(err, sql.ErrNoRows) {
			return errConflito
		}
	}
	if err != nil {
		return err
	}
	var valorMensal int64
	if err = tx.QueryRowContext(ctx, `SELECT valor_centavos FROM mensalidades WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, mensal).Scan(&valorMensal); err != nil {
		return err
	}
	if valorMensal != valor {
		return errConflito
	}
	terminal := p.Status == "refunded" || p.Status == "charged_back"
	_, err = tx.ExecContext(ctx, `INSERT INTO mp_recorrencia_parcelas
		(academia_id,recorrencia_id,mensalidade_id,competencia,vendedor_id,modo,parcela_externa,pagamento_externo,situacao,terminal)
		VALUES($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING`,
		academia, rec, mensal, competencia, vendedor, s.config.Mode, string(parcela.ID), string(p.ID), p.Status, terminal)
	if err != nil {
		return err
	}
	var parcelaRec, parcelaMensal int64
	var pagamento string
	var jaTerminal bool
	err = tx.QueryRowContext(ctx, `SELECT recorrencia_id,mensalidade_id,pagamento_externo,terminal
		FROM mp_recorrencia_parcelas WHERE academia_id=$1 AND modo=$2 AND vendedor_id=$3 AND parcela_externa=$4 FOR UPDATE`,
		academia, s.config.Mode, vendedor, string(parcela.ID)).Scan(&parcelaRec, &parcelaMensal, &pagamento, &jaTerminal)
	if errors.Is(err, sql.ErrNoRows) {
		return errConflito
	}
	if err != nil {
		return err
	}
	if parcelaRec != rec || parcelaMensal != mensal || pagamento != string(p.ID) || (jaTerminal && !terminal) {
		return errConflito
	}
	var existente, exMensal int64
	var ativo bool
	var exForma string
	err = tx.QueryRowContext(ctx, `SELECT id,mensalidade_id,estornado_em IS NULL,forma FROM pagamentos
		WHERE academia_id=$1 AND origem='online' AND provedor='mercado_pago' AND conta_externa=$2 AND referencia_externa=$3`,
		academia, vendedor, string(p.ID)).Scan(&existente, &exMensal, &ativo, &exForma)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if existente != 0 && (exMensal != mensal || exForma != method) {
		return errConflito
	}
	if existente != 0 && ativo && p.Status != "approved" && !terminal {
		return errConflito
	}
	conflito := false
	if p.Status == "approved" {
		if existente != 0 {
			conflito = !ativo
		} else {
			var ocupado bool
			if err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM pagamentos WHERE academia_id=$1
				AND mensalidade_id=$2 AND estornado_em IS NULL)`, academia, mensal).Scan(&ocupado); err != nil {
				return err
			}
			if ocupado {
				conflito = true
			} else {
				_, err = tx.ExecContext(ctx, `INSERT INTO pagamentos(academia_id,mensalidade_id,forma,origem,provedor,conta_externa,referencia_externa)
					VALUES($1,$2,$3,'online','mercado_pago',$4,$5)`, academia, mensal, method, vendedor, string(p.ID))
				if err != nil {
					return err
				}
			}
		}
	} else if terminal {
		if existente == 0 {
			conflito = true
		} else if ativo {
			_, err = tx.ExecContext(ctx, `UPDATE pagamentos SET estornado_em=clock_timestamp(),
				motivo_estorno='Estorno confirmado pelo Mercado Pago' WHERE academia_id=$1 AND id=$2 AND estornado_em IS NULL`, academia, existente)
			if err != nil {
				return err
			}
		}
	}
	_, err = tx.ExecContext(ctx, `UPDATE mp_recorrencia_parcelas SET situacao=$5,terminal=terminal OR $6,
		atualizado_em=clock_timestamp() WHERE academia_id=$1 AND modo=$2 AND vendedor_id=$3 AND parcela_externa=$4`,
		academia, s.config.Mode, vendedor, string(parcela.ID), p.Status, terminal)
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	if conflito {
		return errConflito
	}
	if p.Status == "pending" || p.Status == "in_process" || p.Status == "authorized" {
		return errIndisponivel
	}
	return nil
}

func debitoNoPeriodo(debito, inicio, fim time.Time) bool {
	return !debito.Before(inicio) && !debito.After(fim)
}

func (s *Service) reconciliarPendencias(ctx context.Context, db *sql.DB, academia, recorrencia int64, vendedor, token string) error {
	rows, err := db.QueryContext(ctx, `SELECT parcela_externa FROM mp_recorrencia_pendencias
		WHERE academia_id=$1 AND recorrencia_id=$2 ORDER BY criado_em LIMIT 100`, academia, recorrencia)
	if err != nil {
		return err
	}
	var ids []string
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			rows.Close()
			return err
		}
		ids = append(ids, id)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	var primeira error
	for _, id := range ids {
		if err = s.processarParcela(ctx, db, academia, vendedor, token, id); err != nil && primeira == nil {
			primeira = err
		}
	}
	return primeira
}

// ReconciliarRecorrencia recupera a situação e as parcelas de uma única
// intenção, inclusive se o webhook do provedor nunca chegou.
func (s *Service) ReconciliarRecorrencia(ctx context.Context, db *sql.DB, academia, id int64) error {
	if !s.disponivel() {
		return errIndisponivel
	}
	r, err := lerRecorrencia(db.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
 WHERE academia_id=$1 AND id=$2 AND modo=$3 AND despachada`, academia, id, s.config.Mode))
	if err != nil {
		return err
	}
	token, err := s.accessToken(ctx, db, academia, r.Vendedor)
	if err != nil {
		return err
	}
	referencia := r.Preapproval.String
	if !r.Preapproval.Valid {
		p, e := s.buscarPreapproval(ctx, token, r)
		if e != nil {
			return e
		}
		if _, e = validarPreapproval(p, r); e != nil {
			return e
		}
		referencia = p.ID
	}
	if err = s.sincronizarPreapproval(ctx, db, academia, r.Vendedor, token, referencia); err != nil {
		return err
	}
	busca := s.buscarParcelas(ctx, db, academia, r.Vendedor, token, referencia)
	return errors.Join(busca, s.reconciliarPendencias(ctx, db, academia, r.ID, r.Vendedor, token))
}

func (s *Service) buscarParcelas(ctx context.Context, db *sql.DB, academia int64, vendedor, token, preapproval string) error {
	if !idRecurso(preapproval) {
		return errConflito
	}
	var total *int
	var primeiraFalha error
	vistos := map[string]bool{}
	for offset := 0; offset < 2000; {
		var page struct {
			Results []struct {
				ID          recursoID `json:"id"`
				Preapproval string    `json:"preapproval_id"`
			} `json:"results"`
			Paging struct {
				Total *int `json:"total"`
			} `json:"paging"`
		}
		path := "/authorized_payments/search?preapproval_id=" + preapproval + "&limit=100&offset=" + strconv.Itoa(offset)
		if err := s.chamar(ctx, "GET", path, token, nil, &page, nil); err != nil {
			return err
		}
		if page.Paging.Total == nil || *page.Paging.Total < 0 || *page.Paging.Total > 2000 ||
			len(page.Results) > 100 || offset+len(page.Results) > *page.Paging.Total ||
			(total != nil && *total != *page.Paging.Total) {
			return errIndisponivel
		}
		total = page.Paging.Total
		for _, item := range page.Results {
			id := string(item.ID)
			if item.Preapproval != preapproval || !idRecurso(id) || vistos[id] {
				return errConflito
			}
			vistos[id] = true
			if err := s.processarParcela(ctx, db, academia, vendedor, token, id); err != nil {
				if !errors.Is(err, errIndisponivel) && !errors.Is(err, errConflito) {
					return err
				}
				if primeiraFalha == nil {
					primeiraFalha = err
				}
			}
		}
		offset += len(page.Results)
		if offset == *total {
			return primeiraFalha
		}
		if len(page.Results) == 0 {
			return errIndisponivel
		}
	}
	return errIndisponivel
}
