package ia

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"slices"
)

// PerfilAtendimento só resolve agentes do próprio atendente. Totais de outros
// alunos e modelos internos da equipe não compõem respostas ao público.
type PerfilAtendimento struct {
	perfil agente
}

func CarregarAtendimento(ctx context.Context, db *sql.DB, a, u int64, id string) (PerfilAtendimento, error) {
	p := agente{Nome: "Recepção", Instrucoes: "Use as referências liberadas para responder de forma breve.", Fontes: []string{"biblioteca", "planos", "aulas"}}
	if id != "" {
		if !identificador.MatchString(id) {
			return PerfilAtendimento{}, ErrEntrada
		}
		item, err := lerAgente(db.QueryRowContext(ctx, "SELECT id,versao,perfil FROM ia_agentes WHERE academia_id=$1 AND usuario_id=$2 AND id=$3", a, u, id))
		if errors.Is(err, sql.ErrNoRows) {
			return PerfilAtendimento{}, ErrAcesso
		}
		if err != nil {
			return PerfilAtendimento{}, ErrInterno
		}
		p = item.Perfil
	}
	if !p.valido() {
		return PerfilAtendimento{}, ErrEntrada
	}
	if _, err := autorizarFontes(ctx, db, a, u, p.Fontes); err != nil {
		return PerfilAtendimento{}, err
	}
	return PerfilAtendimento{p}, nil
}

func (p PerfilAtendimento) Usa(fonte string) bool {
	switch fonte {
	case "biblioteca", "planos", "aulas", "equipamentos", "espacos", "especialidades", "exercicios", "produtos":
		return slices.Contains(p.perfil.Fontes, fonte)
	}
	return false
}

func (p PerfilAtendimento) Referencias(ctx context.Context, db *sql.DB, a, u int64, pedido string) (map[string][]string, error) {
	var selecionadas []string
	for _, f := range p.perfil.Fontes {
		if p.Usa(f) {
			selecionadas = append(selecionadas, f)
		}
	}
	fontes, err := consultarFontes(ctx, db, a, u, selecionadas, pedido, true)
	if err != nil {
		return nil, err
	}
	out := map[string][]string{}
	for _, f := range fontes {
		out[f.Fonte] = f.Itens
	}
	return out, nil
}

func (p PerfilAtendimento) Entrada(ctx context.Context, db *sql.DB, a, u int64, pedido string, conversa json.RawMessage, preferencias string) ([]byte, error) {
	fontes, err := p.Referencias(ctx, db, a, u, pedido)
	if err != nil {
		return nil, err
	}
	entrada := pedidoIA{Pedido: pedido, Conversa: conversa, Preferencias: preferencias}
	entrada.usarAgente(p.perfil)
	for _, nome := range p.perfil.Fontes {
		if itens, ok := fontes[nome]; ok {
			entrada.Fontes = append(entrada.Fontes, fonteChat{nome, itens})
		}
	}
	return entrada.serializar()
}
