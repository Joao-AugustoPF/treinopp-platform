# ENTREGA
Versão 66dc5fd0f3f23a04

## Resultado
- C1 · Rotas de consulta, alteração e cancelamento, filtros e campos de aula em `internal/agenda` e `api/partes/agenda.json`. O cenário `qa/cenarios/aulas.mjs` cobre respostas, filtros, autorização, isolamento e status derivados.
- C2 · Aulas e reservas são bloqueadas em transação. O bloqueio do aluno serializa o limite de reservas futuras. Cancelamento preserva presenças existentes e cancela as demais reservas. O cenário cobre os três estados impeditivos, capacidade, idempotência e disputa com cancelamento.
- C3 · A migração 010 materializa faixas de aulas e avaliações com exclusão por academia e treinador. Os gatilhos liberam horários cancelados. O cenário cobre sobreposição nas duas direções, adjacência, liberação e disputa concorrente.
- C4 · Testes Go cobrem validação de datas, tipo, status, erros de exclusão, rotas sem identidade e idempotência. O contrato e o cenário incluem as operações novas.

## Verificações
- `backend/` · `gofmt -l ./internal/agenda` sem saída.
- `backend/` · `go vet ./internal/agenda` concluído sem erros.
- `backend/` · `go test -count=1 ./internal/agenda` passou.
- `backend/` · `node --check qa/cenarios/aulas.mjs` e leitura JSON de `api/partes/agenda.json` passaram.
- Raiz · `node .agents/fluxo.mjs conferir 017` retornou a versão acima.

## Devolução e limites
- O ensaio PostgreSQL e a validação HTTP do contrato gerado ficam para a integração do Codex.
- PUT retorna a aula atualizada com 200. DELETE retorna a aula com 200 e status `cancelled`. A presença já registrada permanece no histórico.
