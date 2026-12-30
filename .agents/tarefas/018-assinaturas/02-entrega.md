# ENTREGA
Versão e83cdf8c4501f407

## Devolução
- I01 · A exclusão por intervalo agora tem o nome `assinaturas_periodos_exclusivos` na subida. A descida remove a restrição em comando próprio antes de remover as colunas, sem CASCADE.

## Verificações
- `backend/` · `gofmt -l ./internal/financeiro` · sem saída.
- `backend/` · `go vet ./internal/financeiro` · código 0.
- `backend/` · `go test -count=1 ./internal/financeiro` · passou.
- `backend/` · leitura do JSON financeiro com `JSON.parse` e `node --check qa/cenarios/assinaturas.mjs` · passaram.
- Raiz · `node .agents/fluxo.mjs conferir 018` · versão acima.

## Limites
- A subida, descida e reaplicação em PostgreSQL isolado ficam na integração do lote, a cargo do coordenador. Não alterei bancos nesta rodada.
