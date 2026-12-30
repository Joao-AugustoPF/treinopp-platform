package treinos

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/ia"
	"treinopp/backend/internal/triagem"
	"treinopp/backend/internal/web"
)

const instrucaoTreino = `Você auxilia um treinador brasileiro a elaborar uma sugestão de treino para revisão humana. Responda somente com um objeto JSON, sem Markdown, links, HTML, ferramentas ou texto adicional. Use apenas os IDs de exercícios fornecidos, sem repetir. Escolha de 1 a 6 exercícios adequados ao nível e objetivo. Não prescreva cargas, diagnósticos ou tratamentos. Use de 1 a 4 séries, 5 a 20 repetições e 30 a 180 segundos de descanso. Mantenha a frequência informada. Se houver preferências, adapte o volume ao tempo disponível, à rotina, à faixa etária e ao foco, sem mencionar dados pessoais. Formato exato: {"nome":"...","tipo":"...","frequenciaSemanal":3,"orientacoes":"...","exercicios":[{"exercicioId":1,"series":3,"repeticoes":10,"descansoSegundos":60,"orientacoes":"..."}]}. Use orientações curtas em português do Brasil.`

type entradaTreinoIA struct {
	TriagemVersao     int64    `json:"triagemVersao,omitempty"`
	Revisada          bool     `json:"revisada,omitempty"`
	Objetivo          string   `json:"objetivo"`
	FrequenciaSemanal int      `json:"frequenciaSemanal"`
	Nivel             string   `json:"nivel"`
	Orientacoes       []string `json:"orientacoes,omitempty"`
	ExercicioIDs      []int64  `json:"exercicioIds,omitempty"`
	AlunoID           *int64   `json:"alunoId,omitempty"`
}

// A mesma leitura estrita protege a entrada HTTP e a resposta não confiável.
func (e *entradaTreinoIA) UnmarshalJSON(b []byte) error {
	type entrada entradaTreinoIA
	return lerJSONTreino(b, (*entrada)(e))
}

func lerJSONTreino(b []byte, destino any) error {
	if len(b) > 16384 || !utf8.Valid(b) {
		return ia.ErrEntrada
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.UseNumber()
	var verificar func(int) error
	verificar = func(profundidade int) error {
		if profundidade > 8 {
			return ia.ErrEntrada
		}
		t, err := d.Token()
		if err != nil || t == nil {
			return ia.ErrEntrada
		}
		if delim, ok := t.(json.Delim); ok {
			switch delim {
			case '{':
				vistos := map[string]bool{}
				for d.More() {
					chave, err := d.Token()
					nome, ok := chave.(string)
					if err != nil || !ok || vistos[nome] {
						return ia.ErrEntrada
					}
					switch nome {
					case "triagemVersao", "revisada", "objetivo", "frequenciaSemanal", "nivel", "orientacoes", "exercicioIds", "alunoId", "nome", "tipo", "exercicios", "exercicioId", "series", "repeticoes", "descansoSegundos":
					default:
						return ia.ErrEntrada
					}
					vistos[nome] = true
					if err := verificar(profundidade + 1); err != nil {
						return err
					}
				}
			case '[':
				for d.More() {
					if err := verificar(profundidade + 1); err != nil {
						return err
					}
				}
			default:
				return ia.ErrEntrada
			}
			if _, err := d.Token(); err != nil {
				return ia.ErrEntrada
			}
		}
		return nil
	}
	if err := verificar(0); err != nil {
		return err
	}
	if _, err := d.Token(); err != io.EOF {
		return ia.ErrEntrada
	}
	d = json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if err := d.Decode(destino); err != nil {
		return ia.ErrEntrada
	}
	return nil
}

var textoPerigosoIA = regexp.MustCompile(`(?i)([<>@]|\b[a-z][a-z0-9+.-]*://|www\.|\]\s*\(|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}\b|\b\d{3}\.?\d{3}\.?\d{3}[-.]?\d{2}\b|\+?\d[\d ()-]{8,}\d)`)

func (e entradaTreinoIA) valida() bool {
	switch e.Objetivo {
	case "forca", "hipertrofia", "resistencia", "condicionamento", "mobilidade", "geral":
	default:
		return false
	}
	if e.FrequenciaSemanal < 1 || e.FrequenciaSemanal > 7 || len(e.Orientacoes) > 4 ||
		(e.Nivel != "iniciante" && e.Nivel != "intermediario" && e.Nivel != "avancado") ||
		(e.AlunoID != nil && *e.AlunoID < 1) || len(e.ExercicioIDs) > 100 ||
		(e.ExercicioIDs != nil && len(e.ExercicioIDs) == 0) {
		return false
	}
	orientacoes := map[string]bool{}
	for _, item := range e.Orientacoes {
		switch item {
		case "movimentos_controlados", "priorizar_tecnica", "progressao_gradual", "atencao_amplitude":
		default:
			return false
		}
		if orientacoes[item] {
			return false
		}
		orientacoes[item] = true
	}
	vistos := map[int64]bool{}
	for _, id := range e.ExercicioIDs {
		if id < 1 || vistos[id] {
			return false
		}
		vistos[id] = true
	}
	return true
}

type candidatoTreino struct {
	ID           int64    `json:"id"`
	Nome         string   `json:"nome"`
	Principais   []string `json:"principais"`
	Movimentos   []string `json:"movimentos"`
	Equipamentos []string `json:"equipamentos"`
	Dificuldade  string   `json:"dificuldade"`
}

func nivelPermitido(nivel, dificuldade string) bool {
	return dificuldade == "Iniciante" || (nivel != "iniciante" && dificuldade == "Intermediário") ||
		(nivel == "avancado" && dificuldade == "Avançado")
}

func movimentoAdequado(objetivo string, movimentos []string) bool {
	for _, m := range movimentos {
		switch objetivo {
		case "mobilidade":
			if m == "Mobilidade" || m == "Alongamento" || m == "Rotação" {
				return true
			}
		case "resistencia", "condicionamento", "geral":
			if m != "Alongamento" && m != "Mobilidade" {
				return true
			}
		default:
			if m == "Empurrar" || m == "Puxar" || m == "Agachamento" || m == "Dobradiça de quadril" ||
				m == "Afundo" || m == "Isolamento" || m == "Core" || m == "Transporte de carga" {
				return true
			}
		}
	}
	return false
}

// Intercala grupos musculares para evitar que o limite privilegie uma só região.
func selecionarCandidatos(itens []candidatoTreino, nivel, objetivo string) []candidatoTreino {
	grupos := map[string][]candidatoTreino{}
	ordem := []string{}
	for _, item := range itens {
		if !nivelPermitido(nivel, item.Dificuldade) || len(item.Principais) == 0 || !movimentoAdequado(objetivo, item.Movimentos) {
			continue
		}
		grupo := item.Principais[0]
		if _, existe := grupos[grupo]; !existe {
			ordem = append(ordem, grupo)
		}
		grupos[grupo] = append(grupos[grupo], item)
	}
	selecionados := make([]candidatoTreino, 0, 18)
	for len(selecionados) < 18 {
		adicionou := false
		for _, grupo := range ordem {
			if len(grupos[grupo]) == 0 {
				continue
			}
			selecionados = append(selecionados, grupos[grupo][0])
			grupos[grupo] = grupos[grupo][1:]
			adicionou = true
			if len(selecionados) == 18 {
				break
			}
		}
		if !adicionou {
			break
		}
	}
	return selecionados
}

func consultarCandidatosTreino(r *http.Request, db *sql.DB, academia int64, ids []int64) ([]candidatoTreino, error) {
	if ids == nil {
		ids = []int64{}
	}
	lista, err := json.Marshal(ids)
	if err != nil {
		return nil, ia.ErrInterno
	}
	rows, err := db.QueryContext(r.Context(), `SELECT e.id,c.nome,c.ficha->'principais',c.ficha->'movimentos',c.ficha->'equipamentos',c.ficha->>'dificuldade'
		FROM exercicios e JOIN catalogo_movekit c ON c.id=e.movekit_id
		WHERE e.academia_id=$1 AND e.arquivado_em IS NULL AND
		($2 OR e.id IN (SELECT value::bigint FROM jsonb_array_elements_text($3::jsonb))) ORDER BY e.id`, academia, len(ids) == 0, string(lista))
	if err != nil {
		return nil, ia.ErrInterno
	}
	defer rows.Close()
	itens := []candidatoTreino{}
	for rows.Next() {
		var item candidatoTreino
		var principais, movimentos, equipamentos []byte
		if rows.Scan(&item.ID, &item.Nome, &principais, &movimentos, &equipamentos, &item.Dificuldade) != nil ||
			json.Unmarshal(principais, &item.Principais) != nil || json.Unmarshal(movimentos, &item.Movimentos) != nil ||
			json.Unmarshal(equipamentos, &item.Equipamentos) != nil {
			return nil, ia.ErrInterno
		}
		itens = append(itens, item)
	}
	if rows.Err() != nil {
		return nil, ia.ErrInterno
	}
	if len(ids) > 0 && len(itens) != len(ids) {
		return nil, ia.ErrEntrada
	}
	return itens, nil
}

func autorizarAlunoIA(r *http.Request, db *sql.DB, academia, usuario, aluno int64) error {
	var status string
	var ativo, permitido bool
	err := db.QueryRowContext(r.Context(), `SELECT a.status,COALESCE(v.ativo,true),EXISTS (
		SELECT 1 FROM papeis_do_vinculo p WHERE p.academia_id=$1 AND p.usuario_id=$2 AND
		(p.papel='admin' OR (p.papel='treinador' AND EXISTS (SELECT 1 FROM treinadores t
		WHERE t.academia_id=a.academia_id AND t.id=a.treinador_id AND t.usuario_id=$2 AND t.status='ativo'))))
		FROM alunos a LEFT JOIN vinculos v ON v.academia_id=a.academia_id AND v.usuario_id=a.usuario_id
		WHERE a.academia_id=$1 AND a.id=$3`, academia, usuario, aluno).Scan(&status, &ativo, &permitido)
	if errors.Is(err, sql.ErrNoRows) {
		return errAusente
	}
	if err != nil {
		return ia.ErrInterno
	}
	if !permitido {
		return ia.ErrAcesso
	}
	if status != "ativo" || !ativo {
		return errConflito
	}
	return nil
}

func equipeAtivaIA(r *http.Request, db *sql.DB, academia, usuario int64) error {
	var permitido bool
	err := db.QueryRowContext(r.Context(), `SELECT EXISTS (SELECT 1 FROM vinculos v JOIN papeis_do_vinculo p
		ON p.academia_id=v.academia_id AND p.usuario_id=v.usuario_id WHERE v.academia_id=$1 AND v.usuario_id=$2 AND v.ativo
		AND (p.papel='admin' OR (p.papel='treinador' AND EXISTS (SELECT 1 FROM treinadores t
		WHERE t.academia_id=v.academia_id AND t.usuario_id=v.usuario_id AND t.status='ativo'))))`, academia, usuario).Scan(&permitido)
	if err != nil {
		return ia.ErrInterno
	}
	if !permitido {
		return ia.ErrAcesso
	}
	return nil
}

type exercicioGerado struct {
	ExercicioID      *int64  `json:"exercicioId"`
	Series           *int    `json:"series"`
	Repeticoes       *int    `json:"repeticoes"`
	DescansoSegundos *int    `json:"descansoSegundos"`
	Orientacoes      *string `json:"orientacoes"`
}

type modeloGerado struct {
	Nome              string            `json:"nome"`
	Tipo              string            `json:"tipo"`
	FrequenciaSemanal int               `json:"frequenciaSemanal"`
	Orientacoes       *string           `json:"orientacoes"`
	Exercicios        []exercicioGerado `json:"exercicios"`
}

type exercicioSugerido struct {
	prescricao
	Nome string `json:"nome"`
}

type modeloSugerido struct {
	Nome              string              `json:"nome"`
	Tipo              string              `json:"tipo"`
	FrequenciaSemanal int                 `json:"frequenciaSemanal"`
	Orientacoes       string              `json:"orientacoes"`
	Exercicios        []exercicioSugerido `json:"exercicios"`
}

var markupIA = regexp.MustCompile("[\\x60\\[\\]{}]|(?i)(javascript:|data:|ftp:)")
var cargaEmTextoIA = regexp.MustCompile(`(?i)\b(kg|kgs|quilos?|quilogramas?|lbs?|libras?|gramas?)\b|\b(peso|carga)\s+(de|em|igual|com)\b`)

func textoSeguroIA(s string, limite int) bool {
	if !textoOpcional(s, limite) || textoPerigosoIA.MatchString(s) || markupIA.MatchString(s) || cargaEmTextoIA.MatchString(s) {
		return false
	}
	for _, c := range s {
		if unicode.IsControl(c) || unicode.Is(unicode.Cf, c) {
			return false
		}
	}
	return true
}

// O provedor escolhe os valores revisáveis. Nomes e IDs vêm da seleção local.
func interpretarTreinoIA(texto string, frequencia int, candidatos []candidatoTreino) (modeloSugerido, error) {
	var saida modeloSugerido
	var gerado modeloGerado
	if lerJSONTreino([]byte(texto), &gerado) != nil || !textoValido(strings.TrimSpace(gerado.Nome), 100) ||
		!textoValido(strings.TrimSpace(gerado.Tipo), 80) || !textoSeguroIA(gerado.Nome, 100) ||
		!textoSeguroIA(gerado.Tipo, 80) || gerado.FrequenciaSemanal != frequencia ||
		gerado.Orientacoes == nil || !textoSeguroIA(*gerado.Orientacoes, 400) ||
		len(gerado.Exercicios) < 1 || len(gerado.Exercicios) > 6 {
		return saida, ia.ErrProvedor
	}
	permitidos := map[int64]string{}
	for _, c := range candidatos {
		permitidos[c.ID] = c.Nome
	}
	m := modelo{Nome: strings.TrimSpace(gerado.Nome), Tipo: strings.TrimSpace(gerado.Tipo),
		FrequenciaSemanal: frequencia, Orientacoes: strings.TrimSpace(*gerado.Orientacoes)}
	for _, e := range gerado.Exercicios {
		if e.ExercicioID == nil || e.Series == nil || e.Repeticoes == nil || e.DescansoSegundos == nil || e.Orientacoes == nil ||
			*e.Series < 1 || *e.Series > 4 || *e.Repeticoes < 5 || *e.Repeticoes > 20 ||
			*e.DescansoSegundos < 30 || *e.DescansoSegundos > 180 || !textoSeguroIA(*e.Orientacoes, 200) {
			return saida, ia.ErrProvedor
		}
		if _, ok := permitidos[*e.ExercicioID]; !ok {
			return saida, ia.ErrProvedor
		}
		m.Exercicios = append(m.Exercicios, prescricao{ExercicioID: *e.ExercicioID, Series: *e.Series,
			Repeticoes: *e.Repeticoes, DescansoSegundos: *e.DescansoSegundos, Orientacoes: strings.TrimSpace(*e.Orientacoes)})
	}
	if !m.valido() {
		return saida, ia.ErrProvedor
	}
	saida = modeloSugerido{Nome: m.Nome, Tipo: m.Tipo, FrequenciaSemanal: m.FrequenciaSemanal, Orientacoes: m.Orientacoes,
		Exercicios: make([]exercicioSugerido, 0, len(m.Exercicios))}
	for _, e := range m.Exercicios {
		saida.Exercicios = append(saida.Exercicios, exercicioSugerido{prescricao: e, Nome: permitidos[e.ExercicioID]})
	}
	return saida, nil
}

// RegistrarIA oferece apenas sugestões. A gravação continua nas rotas de revisão.
func RegistrarIA(mux *http.ServeMux, db *sql.DB, s *ia.Servico) {
	mux.HandleFunc("POST /v1/academias/{id}/ia/treinos", func(w http.ResponseWriter, r *http.Request) {
		academia, usuario, ok := acesso.Require(w, r, db, "admin", "treinador")
		if !ok {
			return
		}
		if err := equipeAtivaIA(r, db, academia, usuario); err != nil {
			ia.ErroHTTP(w, err)
			return
		}
		var entrada entradaTreinoIA
		if !web.Decode(w, r, &entrada) {
			return
		}
		if !entrada.valida() {
			ia.ErroHTTP(w, ia.ErrEntrada)
			return
		}
		if entrada.Orientacoes == nil {
			entrada.Orientacoes = []string{}
		}
		var preferencias map[string]string
		if entrada.AlunoID == nil && (entrada.TriagemVersao != 0 || entrada.Revisada) {
			ia.ErroHTTP(w, ia.ErrEntrada)
			return
		}
		if entrada.AlunoID != nil {
			if err := autorizarAlunoIA(r, db, academia, usuario, *entrada.AlunoID); err != nil {
				if errors.Is(err, errAusente) || errors.Is(err, errConflito) {
					responderErro(w, err)
				} else {
					ia.ErroHTTP(w, err)
				}
				return
			}
			f, err := triagem.Buscar(r.Context(), db, academia, *entrada.AlunoID)
			if err != nil {
				ia.ErroHTTP(w, ia.ErrInterno)
				return
			}
			if f.Estado == "concluida" {
				if f.Versao != entrada.TriagemVersao || f.Respostas["objetivo"] != entrada.Objetivo || f.Respostas["nivel"] != entrada.Nivel || f.Frequencia() != entrada.FrequenciaSemanal {
					erroTriagem(w, triagem.ErrVersao)
					return
				}
				if f.Revisao() && (!entrada.Revisada || len(entrada.ExercicioIDs) == 0) {
					web.Error(w, 409, "conflito", "Revise a ficha e selecione os exercícios permitidos.")
					return
				}
				preferencias = f.Preferencias()
			} else if entrada.TriagemVersao != 0 || f.Estado == "aberta" || f.Estado == "recusada" {
				erroTriagem(w, triagem.ErrVersao)
				return
			}
		}
		candidatos, err := consultarCandidatosTreino(r, db, academia, entrada.ExercicioIDs)
		if err != nil {
			ia.ErroHTTP(w, err)
			return
		}
		candidatos = selecionarCandidatos(candidatos, entrada.Nivel, entrada.Objetivo)
		if len(candidatos) == 0 {
			ia.ErroHTTP(w, ia.ErrEntrada)
			return
		}
		contexto, err := json.Marshal(struct {
			Objetivo          string            `json:"objetivo"`
			FrequenciaSemanal int               `json:"frequenciaSemanal"`
			Nivel             string            `json:"nivel"`
			Orientacoes       []string          `json:"orientacoes"`
			Exercicios        []candidatoTreino `json:"exercicios"`
			Preferencias      map[string]string `json:"preferencias,omitempty"`
		}{entrada.Objetivo, entrada.FrequenciaSemanal, entrada.Nivel, entrada.Orientacoes, candidatos, preferencias})
		if err != nil {
			ia.ErroHTTP(w, ia.ErrInterno)
			return
		}
		if s == nil {
			ia.ErroHTTP(w, ia.ErrIndisponivel)
			return
		}
		texto, err := s.Gerar(r.Context(), db, academia, usuario, "treino", instrucaoTreino, string(contexto))
		if err != nil {
			ia.ErroHTTP(w, err)
			return
		}
		modelo, err := interpretarTreinoIA(texto, entrada.FrequenciaSemanal, candidatos)
		if err != nil {
			ia.ErroHTTP(w, err)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		web.JSON(w, 200, struct {
			Modelo modeloSugerido `json:"modelo"`
		}{modelo})
	})
}
