package mercadopago

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"time"
	_ "time/tzdata"
)

type recorrencia struct {
	ID, Assinatura, Valor                int64
	Referencia, Vendedor, Modo, Situacao string
	Inicio, Fim                          time.Time
	Preapproval, URL                     sql.NullString
	Despachada                           bool
}

type preapproval struct {
	ID        string        `json:"id"`
	Collector identificador `json:"collector_id"`
	Reference string        `json:"external_reference"`
	Live      *bool         `json:"live_mode"`
	Status    string        `json:"status"`
	Init      string        `json:"init_point"`
	Recurring struct {
		Frequency     int         `json:"frequency"`
		FrequencyType string      `json:"frequency_type"`
		Amount        json.Number `json:"transaction_amount"`
		Currency      string      `json:"currency_id"`
		Start         string      `json:"start_date"`
		End           string      `json:"end_date"`
	} `json:"auto_recurring"`
}

type estadoRecorrencia struct {
	Situacao          string `json:"situacao"`
	URL               string `json:"url,omitempty"`
	ParcelasPendentes int    `json:"parcelasPendentes,omitempty"`
}

func idRecurso(id string) bool { return idPreferencia(id) }

func urlAutorizacao(raw, id string) bool {
	if !idRecurso(id) {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" || u.Fragment != "" {
		return false
	}
	switch strings.ToLower(u.Host) {
	case "www.mercadopago.com.br", "www.mercadopago.com", "sandbox.mercadopago.com.br", "sandbox.mercadopago.com":
	default:
		return false
	}
	query, err := url.ParseQuery(u.RawQuery)
	return err == nil && u.Path == "/subscriptions/checkout" && len(query) == 1 &&
		len(query["preapproval_id"]) == 1 && query.Get("preapproval_id") == id
}

func situacaoRemota(status string) (string, bool) {
	switch status {
	case "pending":
		return "pendente", true
	case "authorized":
		return "autorizada", true
	case "paused":
		return "pausada", true
	case "cancelled":
		return "cancelada", true
	default:
		return "", false
	}
}

func validarPreapproval(p preapproval, r recorrencia) (string, error) {
	amount, ok := centavos(p.Recurring.Amount)
	start, e1 := time.Parse(time.RFC3339, p.Recurring.Start)
	end, e2 := time.Parse(time.RFC3339, p.Recurring.End)
	if !idRecurso(p.ID) || (r.Preapproval.Valid && r.Preapproval.String != p.ID) ||
		string(p.Collector) != r.Vendedor || p.Reference != r.Referencia ||
		(p.Live != nil && *p.Live != (r.Modo == "live")) || !ok || amount != r.Valor ||
		p.Recurring.Currency != "BRL" || p.Recurring.Frequency != 1 || p.Recurring.FrequencyType != "months" ||
		e1 != nil || e2 != nil || !start.Equal(r.Inicio) || !end.Equal(r.Fim) {
		return "", errIndisponivel
	}
	status, ok := situacaoRemota(p.Status)
	if !ok || (status == "pendente" && !urlAutorizacao(p.Init, p.ID)) {
		return "", errIndisponivel
	}
	return status, nil
}

const camposRecorrencia = `id,assinatura_id,valor_centavos,referencia,vendedor_id,modo,situacao,inicio_em,fim_em,preapproval_id,url,despachada`

type scanner interface{ Scan(...any) error }

func lerRecorrencia(row scanner) (recorrencia, error) {
	var r recorrencia
	err := row.Scan(&r.ID, &r.Assinatura, &r.Valor, &r.Referencia, &r.Vendedor, &r.Modo, &r.Situacao,
		&r.Inicio, &r.Fim, &r.Preapproval, &r.URL, &r.Despachada)
	return r, err
}

func respostaRecorrencia(r recorrencia) estadoRecorrencia {
	v := estadoRecorrencia{Situacao: r.Situacao}
	if r.Situacao == "pendente" && r.URL.Valid && urlAutorizacao(r.URL.String, r.Preapproval.String) {
		v.URL = r.URL.String
	}
	return v
}

// A primeira cobrança segue o dia do início da assinatura. Uma competência
// paga antecipadamente limita o período enviado ao provedor.
type periodo struct {
	Inicio, Fim      time.Time
	Primeira, Ultima string
}

func periodoRecorrencia(inicio, fim, hoje time.Time, agora time.Time, fuso *time.Location, pagas map[string]bool) (periodo, bool) {
	return periodoNoCalendario(inicio, fim, hoje, agora, fuso, pagas, nil)
}

func periodoNoCalendario(inicio, fim, hoje time.Time, agora time.Time, fuso *time.Location, pagas map[string]bool, ajustadas map[string]time.Time) (periodo, bool) {
	primeiro := time.Date(inicio.Year(), inicio.Month(), 1, 0, 0, 0, 0, time.UTC)
	mesHoje := time.Date(hoje.Year(), hoje.Month(), 1, 0, 0, 0, 0, time.UTC)
	if primeiro.Before(mesHoje) {
		primeiro = mesHoje
	}
	var primeiroDia time.Time
	var ultima string
	limite := fim
	for mes := primeiro; !mes.After(fim) && mes.Year() <= 9999; mes = mes.AddDate(0, 1, 0) {
		ultimo := time.Date(mes.Year(), mes.Month()+1, 0, 0, 0, 0, 0, time.UTC).Day()
		dia := inicio.Day()
		if dia > ultimo {
			dia = ultimo
		}
		venc := time.Date(mes.Year(), mes.Month(), dia, 0, 0, 0, 0, time.UTC)
		if ajustadas != nil {
			venc = ajustadas[mes.Format("2006-01")]
		}
		// Uma autorização mensal não pode avançar sobre um mês dispensado ou uma data irregular.
		irregular := ajustadas != nil && !primeiroDia.IsZero() && venc.Day() != min(primeiroDia.Day(), ultimo)
		if venc.Before(hoje) || venc.After(fim) || irregular || pagas[mes.Format("2006-01")] {
			if !primeiroDia.IsZero() {
				limite = mes.AddDate(0, 0, -1)
				break
			}
			continue
		}
		if primeiroDia.IsZero() {
			primeiroDia = venc
		}
		ultima = mes.Format("2006-01-02")
	}
	if primeiroDia.IsZero() {
		return periodo{}, false
	}
	ultimoMes, err := time.Parse("2006-01-02", ultima)
	if err != nil {
		return periodo{}, false
	}
	fimUltimoMes := ultimoMes.AddDate(0, 1, -1)
	if fimUltimoMes.Before(limite) {
		limite = fimUltimoMes
	}
	deLocal := func(d time.Time, h, m, s int) time.Time {
		return time.Date(d.Year(), d.Month(), d.Day(), h, m, s, 0, fuso)
	}
	de := deLocal(primeiroDia, 0, 0, 0)
	if !de.After(agora) {
		de = agora.Add(5 * time.Minute).Truncate(time.Second)
	}
	if de.In(fuso).Format("2006-01") != primeiroDia.Format("2006-01") {
		return periodo{}, false
	}
	ate := deLocal(limite, 23, 59, 59)
	primeira := time.Date(primeiroDia.Year(), primeiroDia.Month(), 1, 0, 0, 0, 0, time.UTC).Format("2006-01-02")
	return periodo{de.UTC(), ate.UTC(), primeira, ultima}, !ate.Before(de)
}

func dataLocal(s string) (time.Time, error) { return time.Parse("2006-01-02", s) }

// A trava da assinatura também é usada pelo cancelamento financeiro.
func (s *Service) reservarRecorrencia(ctx context.Context, db *sql.DB, academia, assinatura, usuario int64) (recorrencia, error) {
	var vazio recorrencia
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return vazio, err
	}
	defer tx.Rollback()
	if err = lockAcademia(ctx, tx, academia); err != nil {
		return vazio, err
	}
	var inicio, fim, hoje, zona, email, vendedor string
	var valor int64
	var permitido, cancelada bool
	err = tx.QueryRowContext(ctx, `SELECT s.inicio::text,(least(s.fim,coalesce(s.cancelamento_efetivo-1,s.fim)))::text,
		(now() AT TIME ZONE a.fuso)::date::text,a.fuso,al.email,s.valor_centavos,
		EXISTS(SELECT 1 FROM papeis_do_vinculo p JOIN vinculos v USING(academia_id,usuario_id)
		 WHERE p.academia_id=$1 AND p.usuario_id=$3 AND v.ativo AND
		 (p.papel='admin' OR (p.papel='aluno' AND al.usuario_id=$3))), s.cancelada_em IS NOT NULL
		FROM assinaturas s JOIN alunos al ON al.academia_id=s.academia_id AND al.id=s.aluno_id
		JOIN academias a ON a.id=s.academia_id WHERE s.academia_id=$1 AND s.id=$2 FOR UPDATE OF s`,
		academia, assinatura, usuario).Scan(&inicio, &fim, &hoje, &zona, &email, &valor, &permitido, &cancelada)
	if err != nil {
		return vazio, err
	}
	if !permitido {
		return vazio, errAcesso
	}
	r, err := lerRecorrencia(tx.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND assinatura_id=$2 AND modo=$3 AND situacao<>'cancelada' FOR UPDATE`,
		academia, assinatura, s.config.Mode))
	if err == nil {
		return r, tx.Commit()
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return vazio, err
	}
	if cancelada {
		return vazio, errConflito
	}
	var modo string
	err = tx.QueryRowContext(ctx, `SELECT vendedor_id,modo FROM mp_conexoes WHERE academia_id=$1 AND modo=$2
		AND desconectado_em IS NULL FOR SHARE`, academia, s.config.Mode).Scan(&vendedor, &modo)
	if errors.Is(err, sql.ErrNoRows) {
		return vazio, errConflito
	}
	if err != nil {
		return vazio, err
	}
	// O endereço é usado apenas na criação e não é persistido na integração.
	if !emailValido(email) {
		return vazio, errConflito
	}
	rows, err := tx.QueryContext(ctx, `SELECT to_char(m.competencia,'YYYY-MM') FROM mensalidades m
		JOIN pagamentos p ON p.academia_id=m.academia_id AND p.mensalidade_id=m.id AND p.estornado_em IS NULL
		WHERE m.academia_id=$1 AND m.assinatura_id=$2`, academia, assinatura)
	if err != nil {
		return vazio, err
	}
	pagas := map[string]bool{}
	for rows.Next() {
		var mes string
		if err = rows.Scan(&mes); err != nil {
			rows.Close()
			return vazio, err
		}
		pagas[mes] = true
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return vazio, err
	}
	di, e1 := dataLocal(inicio)
	df, e2 := dataLocal(fim)
	dh, e3 := dataLocal(hoje)
	fuso, e4 := time.LoadLocation(zona)
	if e1 != nil || e2 != nil || e3 != nil || e4 != nil {
		return vazio, errConflito
	}
	var pausa bool
	var calendario []byte
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM pausas_matricula WHERE academia_id=$1 AND assinatura_id=$2),
		to_json(vencimentos_ajustados) FROM assinaturas WHERE academia_id=$1 AND id=$2`, academia, assinatura).Scan(&pausa, &calendario)
	if err != nil {
		return vazio, err
	}
	if pausa {
		return vazio, errConflito
	}
	var ajustadas map[string]time.Time
	if len(calendario) > 0 {
		var datas []string
		if err = json.Unmarshal(calendario, &datas); err != nil {
			return vazio, err
		}
		ajustadas = map[string]time.Time{}
		for _, dia := range datas {
			vencimento, err := dataLocal(dia)
			if err != nil {
				return vazio, err
			}
			ajustadas[dia[:7]] = vencimento
		}
	}
	periodo, ok := periodoNoCalendario(di, df, dh, time.Now(), fuso, pagas, ajustadas)
	if !ok {
		return vazio, errConflito
	}
	var checkoutAberto bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM mp_checkouts c JOIN mensalidades m
		ON m.academia_id=c.academia_id AND m.id=c.mensalidade_id WHERE c.academia_id=$1
		AND m.assinatura_id=$2 AND c.modo=$3 AND c.expira_em>clock_timestamp()
		AND m.competencia BETWEEN $4::date AND $5::date)`, academia, assinatura, modo, periodo.Primeira, periodo.Ultima).Scan(&checkoutAberto)
	if err != nil {
		return vazio, err
	}
	if checkoutAberto {
		return vazio, errConflito
	}
	ref, err := aleatorio()
	if err != nil {
		return vazio, err
	}
	r, err = lerRecorrencia(tx.QueryRowContext(ctx, `INSERT INTO mp_recorrencias
		(academia_id,assinatura_id,valor_centavos,referencia,vendedor_id,modo,situacao,inicio_em,fim_em,primeira_competencia,ultima_competencia)
		VALUES($1,$2,$3,$4,$5,$6,'pendente',$7,$8,$9::date,$10::date) RETURNING `+camposRecorrencia,
		academia, assinatura, valor, "tr_"+ref, vendedor, modo, periodo.Inicio, periodo.Fim, periodo.Primeira, periodo.Ultima))
	if err != nil {
		return vazio, err
	}
	return r, tx.Commit()
}

func emailValido(s string) bool {
	return len(s) > 3 && len(s) <= 254 && strings.Count(s, "@") == 1 && !strings.ContainsAny(s, " \t\r\n\x00") &&
		!strings.HasPrefix(s, "@") && !strings.HasSuffix(s, "@")
}

func (s *Service) criarPreapproval(ctx context.Context, token, email string, r recorrencia) (preapproval, error) {
	var p preapproval
	body := map[string]any{
		"reason": "Mensalidade", "external_reference": r.Referencia, "payer_email": email,
		"status": "pending", "back_url": s.config.PanelOrigin + "/financeiro?mercadopago=retorno",
		"auto_recurring": map[string]any{"frequency": 1, "frequency_type": "months", "currency_id": "BRL",
			"transaction_amount": json.Number(fmt.Sprintf("%d.%02d", r.Valor/100, r.Valor%100)),
			"start_date":         r.Inicio.UTC().Format(time.RFC3339), "end_date": r.Fim.UTC().Format(time.RFC3339)},
	}
	err := s.chamar(ctx, "POST", "/preapproval", token, body, &p, map[string]string{"X-Idempotency-Key": r.Referencia})
	return p, err
}

func (s *Service) buscarPreapproval(ctx context.Context, token string, r recorrencia) (preapproval, error) {
	var p preapproval
	if r.Preapproval.Valid {
		if !idRecurso(r.Preapproval.String) {
			return p, errConflito
		}
		err := s.chamar(ctx, "GET", "/preapproval/"+r.Preapproval.String, token, nil, &p, nil)
		return p, err
	}
	var result struct {
		Results []preapproval `json:"results"`
		Paging  struct {
			Total int `json:"total"`
		} `json:"paging"`
	}
	if err := s.chamar(ctx, "GET", "/preapproval/search?q="+url.QueryEscape(r.Referencia)+"&limit=100&offset=0", token, nil, &result, nil); err != nil {
		return p, err
	}
	if result.Paging.Total != len(result.Results) || len(result.Results) > 100 {
		return p, errIndisponivel
	}
	id := ""
	for _, candidate := range result.Results {
		if candidate.Reference == r.Referencia {
			if id != "" || !idRecurso(candidate.ID) {
				return p, errIndisponivel
			}
			id = candidate.ID
		}
	}
	if id == "" {
		return p, errAguardando
	}
	if err := s.chamar(ctx, "GET", "/preapproval/"+id, token, nil, &p, nil); err != nil {
		return p, err
	}
	if p.ID != id {
		return p, errIndisponivel
	}
	return p, nil
}

func (s *Service) autorizarRecorrencia(ctx context.Context, db *sql.DB, academia, assinatura, usuario int64) error {
	var permitido bool
	err := db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM papeis_do_vinculo p
		JOIN vinculos v USING(academia_id,usuario_id) WHERE p.academia_id=s.academia_id
		AND p.usuario_id=$3 AND v.ativo AND (p.papel='admin' OR (p.papel='aluno' AND al.usuario_id=$3)))
		FROM assinaturas s JOIN alunos al ON al.academia_id=s.academia_id AND al.id=s.aluno_id
		WHERE s.academia_id=$1 AND s.id=$2`, academia, assinatura, usuario).Scan(&permitido)
	if err != nil {
		return err
	}
	if !permitido {
		return errAcesso
	}
	return nil
}

func (s *Service) salvarPreapproval(ctx context.Context, tx *sql.Tx, academia int64, r recorrencia, p preapproval) (recorrencia, error) {
	status, err := validarPreapproval(p, r)
	if err != nil {
		return r, err
	}
	// Uma notificação antiga não desfaz um cancelamento em andamento ou confirmado.
	if r.Situacao == "cancelada" && status != "cancelada" {
		return r, errConflito
	}
	if (r.Situacao == "autorizada" || r.Situacao == "pausada") && status == "pendente" {
		return r, errConflito
	}
	if r.Situacao == "cancelando" && status != "cancelada" {
		status = "cancelando"
	}
	var endereco any
	if status == "pendente" {
		endereco = p.Init
	}
	_, err = tx.ExecContext(ctx, `UPDATE mp_recorrencias SET preapproval_id=$3,situacao=$4,url=$5,
		atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, r.ID, p.ID, status, endereco)
	if err != nil {
		return r, err
	}
	r.Preapproval = sql.NullString{String: p.ID, Valid: true}
	r.Situacao = status
	r.URL = sql.NullString{}
	if endereco != nil {
		r.URL = sql.NullString{String: p.Init, Valid: true}
	}
	return r, nil
}

func (s *Service) atualizarRecorrencia(ctx context.Context, db *sql.DB, academia int64, r recorrencia) (estadoRecorrencia, error) {
	token, err := s.accessToken(ctx, db, academia, r.Vendedor)
	if err != nil {
		return estadoRecorrencia{}, err
	}
	return s.atualizarComToken(ctx, db, academia, r, token, "")
}

func (s *Service) atualizarComToken(ctx context.Context, db *sql.DB, academia int64, r recorrencia, token, email string) (estadoRecorrencia, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return estadoRecorrencia{}, err
	}
	defer tx.Rollback()
	r, err = lerRecorrencia(tx.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, r.ID))
	if err != nil {
		return estadoRecorrencia{}, err
	}
	if r.Situacao == "cancelada" || (r.Situacao == "cancelando" && email == "") {
		if email != "" {
			return estadoRecorrencia{}, errConflito
		}
		return respostaRecorrencia(r), tx.Commit()
	}
	var p preapproval
	if email != "" {
		p, err = s.criarPreapproval(ctx, token, email, r)
		if err == nil && p.Status != "pending" {
			err = errIndisponivel
		}
	} else {
		p, err = s.buscarPreapproval(ctx, token, r)
	}
	if err != nil {
		return estadoRecorrencia{}, err
	}
	r, err = s.salvarPreapproval(ctx, tx, academia, r, p)
	if err != nil {
		return estadoRecorrencia{}, err
	}
	if err = tx.Commit(); err != nil {
		return estadoRecorrencia{}, err
	}
	if r.Situacao == "cancelando" {
		return estadoRecorrencia{}, errConflito
	}
	return respostaRecorrencia(r), nil
}

// O token é obtido antes da marca de despacho. Depois da marca, uma resposta
// incerta só pode ser recuperada por consulta à referência.
func (s *Service) prepararDespacho(ctx context.Context, db *sql.DB, academia int64, r recorrencia) (string, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	r, err = lerRecorrencia(tx.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, r.ID))
	if err != nil {
		return "", err
	}
	if r.Situacao == "cancelada" || r.Situacao == "cancelando" {
		return "", errConflito
	}
	if r.Despachada {
		return "", tx.Commit()
	}
	var email string
	err = tx.QueryRowContext(ctx, `SELECT al.email FROM assinaturas s JOIN alunos al
		ON al.academia_id=s.academia_id AND al.id=s.aluno_id
		WHERE s.academia_id=$1 AND s.id=$2`, academia, r.Assinatura).Scan(&email)
	if err != nil {
		return "", err
	}
	if !emailValido(email) {
		return "", errConflito
	}
	_, err = tx.ExecContext(ctx, `UPDATE mp_recorrencias SET despachada=true,atualizado_em=clock_timestamp()
		WHERE academia_id=$1 AND id=$2`, academia, r.ID)
	if err != nil {
		return "", err
	}
	return email, tx.Commit()
}

func (s *Service) iniciarRecorrencia(ctx context.Context, db *sql.DB, academia, assinatura, usuario int64) (estadoRecorrencia, error) {
	if err := s.autorizarRecorrencia(ctx, db, academia, assinatura, usuario); err != nil {
		return estadoRecorrencia{}, err
	}
	if !s.disponivel() {
		return estadoRecorrencia{}, errIndisponivel
	}
	r, err := s.reservarRecorrencia(ctx, db, academia, assinatura, usuario)
	if err != nil {
		return estadoRecorrencia{}, err
	}
	token, err := s.accessToken(ctx, db, academia, r.Vendedor)
	if err != nil {
		return estadoRecorrencia{}, err
	}
	email, err := s.prepararDespacho(ctx, db, academia, r)
	if err != nil {
		return estadoRecorrencia{}, err
	}
	for i := 0; i < 10; i++ {
		v, e := s.atualizarComToken(ctx, db, academia, r, token, email)
		email = ""
		if !errors.Is(e, errAguardando) {
			return v, e
		}
		select {
		case <-ctx.Done():
			return estadoRecorrencia{}, errIndisponivel
		case <-time.After(100 * time.Millisecond):
		}
	}
	return estadoRecorrencia{}, errIndisponivel
}

func (s *Service) consultarRecorrencia(ctx context.Context, db *sql.DB, academia, assinatura, usuario int64) (estadoRecorrencia, error) {
	if err := s.autorizarRecorrencia(ctx, db, academia, assinatura, usuario); err != nil {
		return estadoRecorrencia{}, err
	}
	if !s.disponivel() {
		return estadoRecorrencia{}, errIndisponivel
	}
	r, err := lerRecorrencia(db.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND assinatura_id=$2 AND modo=$3 ORDER BY id DESC LIMIT 1`, academia, assinatura, s.config.Mode))
	if errors.Is(err, sql.ErrNoRows) {
		return estadoRecorrencia{Situacao: "inativa"}, nil
	}
	if err != nil {
		return estadoRecorrencia{}, err
	}
	if r.Situacao == "cancelada" || !r.Despachada {
		return respostaRecorrencia(r), nil
	}
	v, err := s.atualizarRecorrencia(ctx, db, academia, r)
	if errors.Is(err, errAguardando) {
		return respostaRecorrencia(r), nil
	}
	if err != nil {
		return v, err
	}
	token, err := s.accessToken(ctx, db, academia, r.Vendedor)
	if err != nil {
		return v, err
	}
	var admin bool
	err = db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM papeis_do_vinculo p
		JOIN vinculos v USING(academia_id,usuario_id)
		WHERE p.academia_id=$1 AND p.usuario_id=$2 AND p.papel='admin' AND v.ativo)`,
		academia, usuario).Scan(&admin)
	if err != nil {
		return v, err
	}
	if admin {
		atual, e := lerRecorrencia(db.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
			WHERE academia_id=$1 AND id=$2`, academia, r.ID))
		if e != nil {
			return v, e
		}
		if atual.Preapproval.Valid {
			e = s.buscarParcelas(ctx, db, academia, r.Vendedor, token, atual.Preapproval.String)
			if e != nil && !errors.Is(e, errIndisponivel) && !errors.Is(e, errConflito) {
				return v, e
			}
		}
	}
	err = s.reconciliarPendencias(ctx, db, academia, r.ID, r.Vendedor, token)
	if err != nil && !errors.Is(err, errIndisponivel) && !errors.Is(err, errConflito) {
		return v, err
	}
	err = db.QueryRowContext(ctx, `SELECT count(*) FROM mp_recorrencia_pendencias
		WHERE academia_id=$1 AND recorrencia_id=$2`, academia, r.ID).Scan(&v.ParcelasPendentes)
	return v, err
}

func (s *Service) cancelarRecorrencia(ctx context.Context, db *sql.DB, academia, assinatura, usuario int64) error {
	if err := s.autorizarRecorrencia(ctx, db, academia, assinatura, usuario); err != nil {
		return err
	}
	if !s.disponivel() {
		return errIndisponivel
	}
	// Persiste o pedido antes da chamada externa. Uma falha mantém a proteção
	// contra desconexão e permite repetir DELETE para confirmar no provedor.
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var locked int64
	if err = tx.QueryRowContext(ctx, `SELECT id FROM assinaturas WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, assinatura).Scan(&locked); err != nil {
		return err
	}
	r, err := lerRecorrencia(tx.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND assinatura_id=$2 AND modo=$3 ORDER BY id DESC LIMIT 1 FOR UPDATE`, academia, assinatura, s.config.Mode))
	if errors.Is(err, sql.ErrNoRows) {
		return tx.Commit()
	}
	if err != nil {
		return err
	}
	if r.Situacao == "cancelada" {
		return tx.Commit()
	}
	if !r.Despachada {
		_, err = tx.ExecContext(ctx, `UPDATE mp_recorrencias SET situacao='cancelada',url=NULL,
			atualizado_em=clock_timestamp() WHERE academia_id=$1 AND id=$2`, academia, r.ID)
		if err != nil {
			return err
		}
		return tx.Commit()
	}
	_, err = tx.ExecContext(ctx, `UPDATE mp_recorrencias SET situacao='cancelando',url=NULL,atualizado_em=clock_timestamp()
		WHERE academia_id=$1 AND id=$2`, academia, r.ID)
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	token, err := s.accessToken(ctx, db, academia, r.Vendedor)
	if err != nil {
		return err
	}
	tx, err = db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	r, err = lerRecorrencia(tx.QueryRowContext(ctx, `SELECT `+camposRecorrencia+` FROM mp_recorrencias
		WHERE academia_id=$1 AND id=$2 FOR UPDATE`, academia, r.ID))
	if err != nil {
		return err
	}
	if r.Situacao == "cancelada" {
		return tx.Commit()
	}
	p, err := s.buscarPreapproval(ctx, token, r)
	if errors.Is(err, errAguardando) {
		return errIndisponivel
	}
	if err != nil {
		return err
	}
	if _, err = validarPreapproval(p, r); err != nil {
		return err
	}
	if p.Status != "cancelled" {
		id := p.ID
		var resposta preapproval
		err = s.chamar(ctx, "PUT", "/preapproval/"+p.ID, token, map[string]string{"status": "cancelled"}, &resposta,
			map[string]string{"X-Idempotency-Key": r.Referencia + "-cancel"})
		if err != nil {
			return err
		}
		if resposta.ID != id {
			return errConflito
		}
		p = resposta
	}
	if p.Status != "cancelled" {
		return errIndisponivel
	}
	if _, err = s.salvarPreapproval(ctx, tx, academia, r, p); err != nil {
		return err
	}
	return tx.Commit()
}
