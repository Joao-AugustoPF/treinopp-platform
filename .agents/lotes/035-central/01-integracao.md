# INTEGRADA
Versão 099/02/09c646d653ee62e3 100/02/a17d33d4f6f9cbe6 101/01/1f79f23f95c7ab40

## Parecer

As três entregas passaram nas revisões individuais. A versão conjunta retornada por `node .agents/fluxo.mjs integrar` na raiz permaneceu idêntica antes e depois das verificações. Os ensaios usaram PostgreSQL descartável, provedores simulados e dados fictícios.

## Verificações executadas pelo Codex

- Em `backend/`, `node ci/verificar.mjs rapido` passou, incluindo formatação Go, módulos, vet, testes de 29 pacotes Go, build e 31 testes Node. `node api/gerar.mjs --check` e `node clientes/sincronizar.mjs ../../treinup-app --check` confirmaram os contratos.
- Em `backend/`, `node qa/testar.mjs` passou. As 45 migrações foram aplicadas, revertidas e reaplicadas com 83 tabelas ao final. As 191 operações foram conferidas contra o OpenAPI. Os casos de indisponibilidade dos provedores simulados produziram os erros esperados. Foram exercitados isolamento entre espaços, revogação de acesso, recorrência, concorrência, fila, vendas, estornos, comissões, históricos, corte mensal, auditoria e redes.
- Na raiz do painel, `npm test` passou com 213 testes. `npm run typecheck`, `npm run icones:check` (96 ícones locais), `npm run fm:check`, `npm run lint` e `npm run build` passaram com a nova rota `/central/`.
- Em `../treinup-app`, `npm test` passou com 11 testes e `npm run typecheck` passou. A única alteração no app foi a declaração de tipos gerada.
- Em `backend/`, `node --experimental-strip-types qa/navegador/central.mjs` e `node --experimental-strip-types qa/navegador/aulas.mjs` passaram em Chromium com o painel compilado. Conferidos menu, atribuição de treino, filtros e retorno, triagem, comparação, rede, auditoria, agenda, promoção da fila, venda, dois tipos de comissão, acerto, estorno e regressão do cadastro de aulas. Capturas em 1440 e 390 px, navegação da central em 360 px sem transbordamento horizontal.
- Ensaio complementar em `backend/` com `node --experimental-strip-types --input-type=module` e o auxiliar `comPainel`. O roteiro inicial aguardava a central após trocar de espaço, mas a seleção abre a dashboard. Repetido com acesso pelo menu, passou com cinco alunos do personal e duas academias de teste. Retenção de 134 em 145 (92,4%) e ocupação de 30 em 40 (75%) conferidas no consolidado. Nenhuma alteração no produto para esse ensaio.
- `git diff --check` passou em ambos os repositórios. Git sinalizou apenas conversão futura de fim de linha em `.agents/ATIVA`. Nenhum commit ou publicação neste lote.

## Limites

Consulte o [guia da Central](../../../backend/qa/CENTRAL.md) para critérios, cálculos, permissões e implantação. As migrações 042 a 045 foram testadas em QA e não foram aplicadas a bancos persistentes. As telas ficam no painel. Uma venda registra um produto e sua quantidade. Acertos são internos, sem repasses ou emissão fiscal pela loja. A auditoria registra operações de escrita da equipe a partir da atualização, sem diferenças por campo e fora da transação de negócio. O histórico não recupera triagens sobrescritas antes da migração. A consolidação compara unidades sob administração comum.
