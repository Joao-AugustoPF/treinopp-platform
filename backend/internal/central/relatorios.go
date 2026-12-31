package central

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"

	"treinopp/backend/internal/acesso"
	"treinopp/backend/internal/web"
)

// A autorização de todas as unidades e as somas usam o mesmo snapshot.
// Agregações separadas evitam multiplicar receitas pelo número de reservas.
const relatorioMensal = `WITH solicitadas AS (
 SELECT $1::bigint AS id WHERE $3::bigint=0
 UNION ALL
 SELECT u.academia_id FROM unidades_rede u JOIN redes_gestao r ON r.id=u.rede_id
 WHERE r.academia_id=$1 AND r.gestor_id=$2 AND r.id=$3
 ), autorizadas AS (
 SELECT g.id,g.nome,g.fuso,(now() AT TIME ZONE g.fuso)::date AS hoje,
 $4::date mes,($4::date + interval '1 month')::date seguinte
 FROM solicitadas s JOIN academias g ON g.id=s.id
 JOIN vinculos v ON v.academia_id=g.id AND v.usuario_id=$2 AND v.ativo
 JOIN papeis_do_vinculo p ON p.academia_id=g.id AND p.usuario_id=$2 AND p.papel='admin'
 WHERE $3=0 OR g.tipo='academia'
 ), limites AS (
 SELECT *,mes::timestamp AT TIME ZONE fuso AS inicio,
 seguinte::timestamp AT TIME ZONE fuso AS fim,least(seguinte-1,hoje) AS corte
 FROM autorizadas WHERE (SELECT count(*) FROM autorizadas)=(SELECT count(*) FROM solicitadas)
 )
 SELECT jsonb_build_object('unidades',jsonb_agg(jsonb_build_object(
 'id',l.id,'nome',l.nome,'mensalidadesCentavos',m.liquido,'vendasCentavos',v.liquido,
 'base',al.base,'retidos',al.retidos,'vencidas',i.vencidas,'emAtraso',i.em_atraso,
 'atrasoCentavos',i.saldo,'reservas',o.reservas,'vagas',o.vagas,'aulas',o.aulas
 ) ORDER BY l.nome,l.id))
 FROM limites l
 CROSS JOIN LATERAL (
 SELECT coalesce(sum(m.valor_centavos) FILTER (WHERE p.pago_em>=l.inicio AND p.pago_em<l.fim),0)
 -coalesce(sum(m.valor_centavos) FILTER (WHERE p.estornado_em>=l.inicio AND p.estornado_em<l.fim),0) AS liquido
 FROM pagamentos p JOIN mensalidades m ON (m.academia_id,m.id)=(p.academia_id,p.mensalidade_id)
 WHERE p.academia_id=l.id AND ((p.pago_em>=l.inicio AND p.pago_em<l.fim) OR (p.estornado_em>=l.inicio AND p.estornado_em<l.fim))
 ) m
 CROSS JOIN LATERAL (
 SELECT coalesce(sum(valor_centavos) FILTER (WHERE realizada_em>=l.inicio AND realizada_em<l.fim),0)
 -coalesce(sum(valor_centavos) FILTER (WHERE estornada_em>=l.inicio AND estornada_em<l.fim),0) AS liquido
 FROM central_vendas WHERE academia_id=l.id AND ((realizada_em>=l.inicio AND realizada_em<l.fim) OR (estornada_em>=l.inicio AND estornada_em<l.fim))
 ) v
 CROSS JOIN LATERAL (
 SELECT count(*) AS base,count(*) FILTER(WHERE EXISTS (
 SELECT 1 FROM assinaturas atual WHERE atual.academia_id=l.id AND atual.aluno_id=antes.aluno_id
 AND atual.inicio<=l.corte AND coalesce(atual.cancelamento_efetivo,atual.fim+1)>l.corte)) retidos
 FROM assinaturas antes WHERE antes.academia_id=l.id AND antes.inicio<l.mes
 AND coalesce(antes.cancelamento_efetivo,antes.fim+1)>=l.mes AND l.hoje>=l.mes
 ) al
 CROSS JOIN LATERAL (
 SELECT count(*) vencidas,count(*) FILTER(WHERE aberta) em_atraso,coalesce(sum(valor_centavos) FILTER(WHERE aberta),0) saldo FROM (
 SELECT m.valor_centavos,NOT EXISTS(SELECT 1 FROM pagamentos p WHERE p.academia_id=l.id
 AND p.mensalidade_id=m.id AND p.pago_em<l.fim AND (p.estornado_em IS NULL OR p.estornado_em>=l.fim)) aberta
 FROM mensalidades m WHERE m.academia_id=l.id AND m.vencimento>=l.mes AND m.vencimento<least(l.seguinte,l.hoje)
 ) cobrancas
 ) i
 CROSS JOIN LATERAL (
 SELECT count(*) aulas,coalesce(sum(a.capacidade),0) vagas,
 coalesce(sum((SELECT count(*) FROM reservas r WHERE r.academia_id=l.id AND r.aula_id=a.id AND r.cancelada_em IS NULL)),0) reservas
 FROM aulas a WHERE a.academia_id=l.id AND a.inicio>=l.inicio AND a.inicio<l.fim AND a.status<>'cancelled'
 ) o HAVING count(*)>0`

func (a api) relatorios(w http.ResponseWriter, r *http.Request) {
	base, autor, ok := acesso.Require(w, r, a.db, "admin")
	if !ok {
		return
	}
	q := r.URL.Query()
	if !mesValido(q["mes"]) {
		invalido(w)
		return
	}
	rede, ok := web.OptionalID(w, r, "redeId")
	if !ok {
		return
	}
	var resultado json.RawMessage
	err := a.db.QueryRowContext(r.Context(), relatorioMensal, base, autor, rede, q.Get("mes")+"-01").Scan(&resultado)
	if errors.Is(err, sql.ErrNoRows) {
		ausente(w)
		return
	}
	if err != nil {
		falha(w)
		return
	}
	web.JSON(w, 200, resultado)
}
