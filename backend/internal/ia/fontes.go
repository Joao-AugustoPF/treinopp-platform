package ia

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"unicode"
	"unicode/utf8"

	"treinopp/backend/internal/web"
)

type fonteChat struct {
	Fonte string   `json:"fonte"`
	Itens []string `json:"itens"`
}

type acessoFonte int

const (
	equipe acessoFonte = iota
	treino
	gestao
)

type parametrosFonte int

const (
	buscarTermos parametrosFonte = iota
	semBusca
	resumirAlunos
	buscarBiblioteca
)

type fonteIA struct {
	acesso     acessoFonte
	consulta   string
	parametros parametrosFonte
}

// Os únicos fragmentos SQL são definidos aqui. Termos do pedido entram como parâmetros.
// Em catálogos grandes, o título tem mais peso que sinônimos, grupo muscular e equipamento.
func catalogo(consulta string) string {
	return ordenarCatalogo(consulta, "")
}

func ordenarCatalogo(consulta, desempate string) string {
	return `SELECT nome, detalhe FROM (` + consulta + `) itens
    ORDER BY (SELECT coalesce(sum(
        CASE WHEN strpos(translate(lower(nome),'áàâãéêíóôõúç','aaaaeeiooouc'),termo)>0 THEN 3
        WHEN strpos(translate(lower(busca),'áàâãéêíóôõúç','aaaaeeiooouc'),termo)>0 THEN 1 ELSE 0 END),0)
        FROM unnest($2::text[]) termo) DESC, ` + desempate + ` lower(nome), nome, detalhe LIMIT 8`
}

// Só totais de atividade. Treinadores têm acesso aos alunos associados ao seu cadastro ativo. Não entram nomes, fichas, orientações individuais ou dados de saúde.
const alunosVisiveis = ` AND ($2::boolean OR EXISTS (
    SELECT 1 FROM alunos al JOIN treinadores tr ON tr.academia_id=al.academia_id AND tr.id=al.treinador_id
    WHERE al.academia_id=$1 AND al.id=reg.aluno_id AND tr.usuario_id=$3 AND tr.status='ativo'))`

var fontesIA = map[string]fonteIA{
	"biblioteca": {parametros: buscarBiblioteca, consulta: trechosBiblioteca},
	"planos": {consulta: catalogo(`SELECT nome, duracao_meses||CASE WHEN duracao_meses=1 THEN ' mês' ELSE ' meses' END||' · R$ '|| (valor_centavos/100)||','||lpad((valor_centavos%100)::text,2,'0') AS detalhe, '' AS busca
        FROM planos WHERE academia_id=$1 AND ativo`)},
	"aulas": {parametros: semBusca, consulta: `SELECT a.nome, to_char(a.inicio AT TIME ZONE e.fuso,'DD/MM/YYYY HH24:MI')||' ('||e.fuso||') · '||greatest(0,a.capacidade-(SELECT count(*) FROM reservas r WHERE r.academia_id=a.academia_id AND r.aula_id=a.id AND r.cancelada_em IS NULL))||' vaga(s) no momento da consulta'
        FROM aulas a JOIN academias e ON e.id=a.academia_id WHERE a.academia_id=$1 AND a.inicio>=now() AND a.status IN ('scheduled','confirmed') ORDER BY a.inicio,a.id LIMIT 8`},
	// Entre empates, intercale grupos musculares e priorize movimentos já usados pelo espaço.
	"exercicios": {acesso: treino, consulta: ordenarCatalogo(`WITH usados AS (
        SELECT x.exercicio_id, count(*) AS total FROM modelos_treino_exercicios x
        JOIN modelos_treino m ON m.academia_id=x.academia_id AND m.id=x.modelo_id
        WHERE m.academia_id=$1 AND m.arquivado_em IS NULL AND NOT m.individual GROUP BY x.exercicio_id
    )
    SELECT e.nome, concat_ws(' · ', c.ficha->>'dificuldade',
        (SELECT string_agg(v,', ') FROM jsonb_array_elements_text(c.ficha->'principais') v),
        (SELECT string_agg(v,', ') FROM jsonb_array_elements_text(c.ficha->'equipamentos') v)) AS detalhe,
        concat_ws(' ',c.busca,c.ficha->>'dificuldade') AS busca, u.total,
        row_number() OVER (PARTITION BY c.ficha->'principais'->>0 ORDER BY u.total DESC NULLS LAST, e.nome, e.id) AS rodada
        FROM exercicios e LEFT JOIN catalogo_movekit c ON c.id=e.movekit_id
        LEFT JOIN usados u ON u.exercicio_id=e.id
        WHERE e.academia_id=$1 AND e.arquivado_em IS NULL`, "rodada, total DESC NULLS LAST,")},
	"modelos": {acesso: treino, consulta: catalogo(`SELECT m.nome, concat_ws(' · ',nullif(m.tipo,''),
        CASE WHEN m.frequencia_semanal>0 THEN m.frequencia_semanal||'x por semana' END,
        lista.total||CASE lista.total WHEN 1 THEN ' exercício' ELSE ' exercícios' END, lista.amostra) AS detalhe,
        concat_ws(' ',m.tipo,lista.amostra) AS busca FROM modelos_treino m
        CROSS JOIN LATERAL (
            SELECT count(*) AS total, string_agg(e.nome,', ' ORDER BY x.posicao) FILTER(WHERE x.posicao<3) AS amostra
            FROM modelos_treino_exercicios x JOIN exercicios e ON e.academia_id=x.academia_id AND e.id=x.exercicio_id
            WHERE x.academia_id=m.academia_id AND x.modelo_id=m.id AND e.arquivado_em IS NULL
        ) lista WHERE m.academia_id=$1 AND m.arquivado_em IS NULL AND NOT m.individual`)},
	"equipamentos": {acesso: treino, consulta: catalogo(`SELECT nome, coalesce(nullif(tipo,nome),'') AS detalhe, coalesce(tipo,'') AS busca
        FROM equipamentos_treino WHERE academia_id=$1 AND arquivado_em IS NULL`)},
	"especialidades": {consulta: catalogo(`SELECT DISTINCT trim(v) AS nome, '' AS detalhe, '' AS busca
        FROM treinadores, jsonb_array_elements_text(especialidades) v WHERE academia_id=$1 AND status='ativo' AND trim(v)<>''`)},
	"espacos": {consulta: catalogo(`SELECT local AS nome, count(*)||CASE WHEN count(*)=1 THEN ' aula agendada' ELSE ' aulas agendadas' END AS detalhe, '' AS busca
        FROM aulas WHERE academia_id=$1 AND inicio>=now() AND status IN ('scheduled','confirmed') GROUP BY local`)},
	"frequencia": {acesso: treino, parametros: resumirAlunos, consulta: `SELECT CASE WHEN $2 THEN 'Academia' ELSE 'Meus alunos' END||' · últimos 30 dias',
        'Presenças em aulas '||count(*)||' · Alunos presentes '||count(DISTINCT reg.aluno_id)
        FROM reservas reg JOIN presencas p ON p.academia_id=reg.academia_id AND p.reserva_id=reg.id
        JOIN aulas a ON a.academia_id=reg.academia_id AND a.id=reg.aula_id
        WHERE reg.academia_id=$1 AND reg.cancelada_em IS NULL AND a.status<>'cancelled' AND a.inicio BETWEEN now()-interval '30 days' AND now()` + alunosVisiveis + ` HAVING count(*)>0`},
	"treinos": {acesso: treino, parametros: resumirAlunos, consulta: `SELECT CASE WHEN $2 THEN 'Academia' ELSE 'Meus alunos' END||' · últimos 30 dias',
        'Treinos atribuídos '||count(*)||' · Concluídos desse grupo '||count(reg.concluido_em)||' · Alunos com treino '||count(DISTINCT reg.aluno_id)
        FROM treinos reg WHERE reg.academia_id=$1 AND reg.criado_em BETWEEN now()-interval '30 days' AND now()` + alunosVisiveis + ` HAVING count(*)>0`},
	"produtos": {acesso: gestao, consulta: catalogo(`SELECT nome, 'R$ '||(preco_centavos/100)||','||lpad((preco_centavos%100)::text,2,'0')||' · '||saldo||' em estoque' AS detalhe, '' AS busca
        FROM produtos_loja WHERE academia_id=$1 AND saldo>0`)},
}

func validarFontes(fontes []string) (acessoFonte, error) {
	var minimo acessoFonte
	vistas := make(map[string]bool)
	for _, nome := range fontes {
		f, ok := fontesIA[nome]
		if !ok || vistas[nome] {
			return equipe, ErrEntrada
		}
		vistas[nome] = true
		minimo = max(minimo, f.acesso)
	}
	return minimo, nil
}

// A fila roda sem requisição HTTP. Revalide o vínculo ao consultar os dados, inclusive nos ajustes.
func autorizarFontes(ctx context.Context, db *sql.DB, a, u int64, fontes []string) (bool, error) {
	minimo, err := validarFontes(fontes)
	if err != nil || len(fontes) == 0 {
		return false, err
	}
	var admin, treinador, recepcao bool
	err = db.QueryRowContext(ctx, `SELECT coalesce(bool_or(p.papel='admin'),false), coalesce(bool_or(p.papel='treinador'),false), coalesce(bool_or(p.papel='recepcao'),false)
        FROM vinculos v JOIN papeis_do_vinculo p USING(academia_id,usuario_id)
        WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo`, a, u).Scan(&admin, &treinador, &recepcao)
	if err != nil {
		return false, ErrInterno
	}
	if admin || treinador && minimo <= treino || recepcao && minimo == equipe {
		return admin, nil
	}
	return false, ErrAcesso
}

func termosDoPedido(texto string) []string {
	palavras := strings.FieldsFunc(strings.ToLower(texto), func(r rune) bool { return !unicode.IsLetter(r) })
	termos := []string{}
	vistos := map[string]bool{}
	for _, palavra := range palavras {
		if utf8.RuneCountInString(palavra) < 3 || len(palavra) > 60 {
			continue
		}
		termo := normalizarTermos.Replace(palavra)
		switch termo {
		case "com", "para", "que", "uma", "dos", "das", "por", "sem", "quais", "sobre", "como", "sao", "treino", "exercicios", "exercicio":
			continue
		}
		if !vistos[termo] {
			termos = append(termos, termo)
			vistos[termo] = true
		}
		if len(termos) == 18 {
			break
		}
	}
	return termos
}

var normalizarTermos = strings.NewReplacer("á", "a", "à", "a", "â", "a", "ã", "a", "é", "e", "ê", "e", "í", "i", "ó", "o", "ô", "o", "õ", "o", "ú", "u", "ç", "c")

func contextoChat(ctx context.Context, db *sql.DB, a, u int64, fontes []string, pedido string) ([]fonteChat, error) {
	return consultarFontes(ctx, db, a, u, fontes, pedido, false)
}

func consultarFontes(ctx context.Context, db *sql.DB, a, u int64, fontes []string, pedido string, atendimento bool) ([]fonteChat, error) {
	admin, err := autorizarFontes(ctx, db, a, u, fontes)
	if err != nil {
		return nil, err
	}
	termos := termosDoPedido(pedido)
	out := []fonteChat{}
	for _, nome := range fontes {
		f := fontesIA[nome]
		args := []any{a}
		switch f.parametros {
		case resumirAlunos:
			args = append(args, admin, u)
		case buscarBiblioteca:
			args = append(args, termos, u, atendimento)
		case buscarTermos:
			args = append(args, termos)
		}
		itens, err := lerItens(ctx, db, f.consulta, args...)
		if err != nil {
			return nil, err
		}
		out = append(out, fonteChat{nome, itens})
	}
	return out, nil
}

func lerItens(ctx context.Context, db *sql.DB, consulta string, args ...any) ([]string, error) {
	rows, err := db.QueryContext(ctx, consulta, args...)
	if err != nil {
		return nil, ErrInterno
	}
	defer rows.Close()
	itens := []string{}
	for rows.Next() {
		var titulo, detalhe string
		if rows.Scan(&titulo, &detalhe) != nil {
			return nil, ErrInterno
		}
		item := strings.TrimSpace(titulo)
		if detalhe != "" {
			item += " · " + detalhe
		}
		if item != "" && !restrito(item) {
			itens = append(itens, item)
		}
	}
	if rows.Err() != nil {
		return nil, ErrInterno
	}
	return itens, nil
}

type pedidoIA struct {
	Conversa     json.RawMessage `json:"conversa,omitempty"`
	Preferencias string          `json:"preferencias,omitempty"`
	Papel        string          `json:"papel,omitempty"`
	Conhecimento string          `json:"conhecimento,omitempty"`
	Orientacoes  string          `json:"orientacoes,omitempty"`
	Pedido       string          `json:"pedido"`
	Fontes       []fonteChat     `json:"fontes"`
	Historico    []turno         `json:"historico,omitempty"`
	Anterior     string          `json:"versaoAnterior,omitempty"`
	Ajuste       string          `json:"ajuste,omitempty"`
}

func (p *pedidoIA) usarAgente(a agente) {
	p.Papel = a.Nome
	p.Conhecimento = a.Conhecimento
	p.Orientacoes = a.Instrucoes
}

// O limite vale para o JSON em bytes, após os escapes. Descarte primeiro as trocas
// mais antigas, depois os últimos itens de cada lista. Preserve o primeiro de cada fonte.
// A entrega compartilha a fatia de fontes e registra exatamente os itens enviados.
func (p *pedidoIA) serializar() ([]byte, error) {
	for {
		dados, err := json.Marshal(p)
		if err != nil {
			return nil, ErrEntrada
		}
		if len(dados) <= limiteEntradaIA {
			return dados, nil
		}
		if len(p.Historico) > 0 {
			p.Historico = p.Historico[1:]
			continue
		}
		maior := -1
		for i, f := range p.Fontes {
			if len(f.Itens) > 1 && (maior < 0 || len(f.Itens) > len(p.Fontes[maior].Itens)) {
				maior = i
			}
		}
		if maior < 0 {
			return nil, ErrEntrada
		}
		itens := p.Fontes[maior].Itens
		p.Fontes[maior].Itens = itens[:len(itens)-1]
	}
}

func previaFontes(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		a, u, ok := acessoEquipe(w, r, db, false)
		if !ok {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		var b struct {
			Fontes []string `json:"fontes"`
			Pedido string   `json:"pedido"`
		}
		if !web.Decode(w, r, &b) {
			return
		}
		if b.Fontes == nil || b.Pedido != "" && !textoChat(b.Pedido, 1800) {
			ErroHTTP(w, ErrEntrada)
			return
		}
		fontes, err := contextoChat(r.Context(), db, a, u, b.Fontes, b.Pedido)
		if err != nil {
			ErroHTTP(w, err)
			return
		}
		web.JSON(w, 200, struct {
			Fontes []fonteChat `json:"fontes"`
		}{fontes})
	}
}
