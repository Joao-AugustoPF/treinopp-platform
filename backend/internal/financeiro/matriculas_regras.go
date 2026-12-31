package financeiro

import (
	"strings"
	"time"
)

type pedidoMatricula struct {
	Acao    string `json:"acao"`
	Retorno string `json:"retorno,omitempty"`
	Aluno   int64  `json:"alunoId,omitempty"`
	Unidade int64  `json:"academiaId,omitempty"`
	Plano   int64  `json:"planoId,omitempty"`
	Motivo  string `json:"motivo,omitempty"`
	Revisao string `json:"revisao,omitempty"`
}

func (p pedidoMatricula) valido() bool {
	if (p.Motivo != "" && !textoValido(p.Motivo, 300)) || (p.Revisao != "" && !textoValido(p.Revisao, 64)) {
		return false
	}
	if p.Acao != "congelar" && p.Retorno != "" {
		return false
	}
	switch p.Acao {
	case "congelar", "trancar", "reativar":
		_, ok := dataCivil(p.Retorno)
		return (p.Acao != "congelar" || ok) && p.Aluno == 0 && p.Plano == 0 && p.Unidade == 0
	case "trocar":
		return p.Plano > 0 && p.Unidade == 0 && p.Aluno == 0
	case "transferir":
		return p.Aluno > 0 && p.Unidade == 0 && p.Plano == 0 || p.Aluno == 0 && p.Unidade > 0 && p.Plano > 0
	}
	return false
}

type previsaoMatricula struct {
	Revisao  string `json:"revisao"`
	Dia      string `json:"dia"`
	Fim      string `json:"fim"`
	Valor    int64  `json:"valorCentavos"`
	Emitidas int    `json:"emitidas"`
	Proxima  string `json:"proximoVencimento,omitempty"`
	Detalhe  string `json:"detalhe"`
}

type contratoMatricula struct {
	Academia, Aluno, Plano, ID, Valor int64
	Nome, Condicoes, Inicio, Fim      string
	Duracao                           int
	Vencimentos                       []string
}

type situacaoMatricula struct {
	contratoMatricula
	Hoje                           string
	Ultimo                         int64
	Pausa                          int64
	TipoPausa, Retorno, DiaPausa   string
	Pausas                         int
	Emitidas                       []string
	Atraso, Recorrencia, Cancelada bool
}

func (s situacaoMatricula) pode(p pedidoMatricula, r regrasMatricula) error {
	if s.Cancelada || s.Hoje < s.Inicio || s.Hoje > s.Fim {
		return conflitoMatricula("A matrícula não está em vigor.")
	}
	if s.Recorrencia {
		return conflitoMatricula("Interrompa o pagamento automático no Mercado Pago antes de alterar a matrícula.")
	}
	if r.Motivo && p.Motivo == "" {
		return conflitoMatricula("Informe o motivo da alteração.")
	}
	if p.Acao == "reativar" {
		if s.Pausa == 0 {
			return conflitoMatricula("Esta matrícula já está ativa.")
		}
		if s.TipoPausa == "congelar" && !r.Antecipar {
			return conflitoMatricula("O retorno será automático na data prevista.")
		}
		return nil
	}
	if s.Pausa != 0 {
		return conflitoMatricula("Reative a matrícula antes de fazer outra alteração.")
	}
	if r.EmDia && s.Atraso {
		return conflitoMatricula("Regularize as mensalidades em atraso deste aluno.")
	}
	if (p.Acao == "trancar" || p.Acao == "congelar") && r.Pausas > 0 && s.Pausas >= r.Pausas {
		return conflitoMatricula("O limite de pausas desta matrícula foi atingido.")
	}
	if p.Acao == "trocar" && p.Plano == s.Plano || p.Acao == "transferir" && (p.Aluno == s.Aluno || p.Unidade == s.Academia) {
		return errInvalido
	}
	if p.Acao == "congelar" {
		n := diasEntre(s.Hoje, p.Retorno)
		if n < r.Minimo || n > 3650 || r.Maximo > 0 && n > r.Maximo {
			return conflitoMatricula("A data de retorno está fora do período permitido.")
		}
	}
	if p.Acao == "congelar" && !r.Congelar || p.Acao == "trancar" && !r.Trancar ||
		p.Acao == "trocar" && !r.Trocar || p.Aluno != 0 && !r.TransferirAluno || p.Unidade != 0 && !r.TransferirUnidade {
		return conflitoMatricula("Esta ação está desativada nas regras da academia.")
	}
	return nil
}

func diasEntre(inicio, fim string) int {
	de, _ := dataCivil(inicio)
	ate, _ := dataCivil(fim)
	return int(ate.Unix()-de.Unix()) / 86400
}

func somarDias(dia string, n int) string {
	d, _ := dataCivil(dia)
	return d.AddDate(0, 0, n).Format(time.DateOnly)
}

// Os vencimentos são civis. O fim de um mês curto não altera o dia de referência do próximo.
func calendario(inicio string, duracao int) []string {
	d, _ := dataCivil(inicio)
	mes := time.Date(d.Year(), d.Month(), 1, 0, 0, 0, 0, time.UTC)
	datas := make([]string, 0, duracao)
	for i := 0; i < duracao; i++ {
		venc, _ := vencimento(d, duracao, mes.AddDate(0, i, 0).Format("2006-01"))
		datas = append(datas, venc.Format(time.DateOnly))
	}
	return datas
}

func mesesOcupados(emitidas []string) map[string]bool {
	ocupadas := map[string]bool{}
	for _, data := range emitidas {
		ocupadas[data[:7]] = true
	}
	return ocupadas
}

// Uma parcela por competência. Datas passadas ou já faturadas não são deslocadas.
func aplicarPausa(s situacaoMatricula, p pedidoMatricula) (contratoMatricula, string, error) {
	c := s.contratoMatricula
	if p.Acao == "trancar" {
		return c, "Trancamento até reativação manual", nil
	}
	inicio, retorno, tipo := s.Hoje, p.Retorno, p.Acao
	detalhe := "Retorno automático"
	if p.Acao == "reativar" {
		inicio, retorno, tipo = s.DiaPausa, s.Hoje, s.TipoPausa
		detalhe = "Retorno manual"
	}
	dias := diasEntre(inicio, retorno)
	if tipo == "congelar" {
		if p.Acao == "reativar" {
			c.Fim = somarDias(c.Fim, -diasEntre(s.Hoje, s.Retorno))
		} else {
			c.Fim = somarDias(c.Fim, dias)
		}
		if len(c.Fim) != 10 {
			return c, "", errInvalido
		}
	}
	cobradas := mesesOcupados(s.Emitidas)
	c.Vencimentos = []string{}
	for _, v := range s.Vencimentos {
		if cobradas[v[:7]] {
			continue
		}
		if v >= inicio {
			if tipo == "trancar" && v < retorno {
				continue
			}
			if tipo == "congelar" {
				v = somarDias(v, dias)
			}
		}
		if len(c.Vencimentos) > 0 && c.Vencimentos[len(c.Vencimentos)-1][:7] >= v[:7] {
			anterior, _ := dataCivil(c.Vencimentos[len(c.Vencimentos)-1])
			v = time.Date(anterior.Year(), anterior.Month()+1, 1, 0, 0, 0, 0, time.UTC).Format(time.DateOnly)
		}
		if cobradas[v[:7]] || v > c.Fim {
			return c, "", conflitoMatricula("O novo calendário conflita com uma competência já emitida ou com o fim da matrícula.")
		}
		c.Vencimentos = append(c.Vencimentos, v)
	}
	return c, detalhe, nil
}

func arrayDatas(dias []string) string { return "{" + strings.Join(dias, ",") + "}" }
