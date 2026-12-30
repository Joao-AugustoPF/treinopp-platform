# ENTREGA
Versão 4869f96ef9dff809

## Resultado
- C1 · Rotas da caixa própria, filtros, paginação, leitura e limpeza, dispositivos com geração e transferência. `internal/avisos/http.go`, contrato e cenário HTTP 027.
- C2 · Comunicados com chave por autor, histórico administrativo e cancelamento. Testes de idempotência, autoria, permissão e isolamento em `qa/cenarios/avisos.mjs`.
- C3 · Migração 017 define eventos elegíveis, fila única e vínculo de dispositivo. `cmd/avisos` prepara eventos e processa entregas quando explicitamente habilitado. `processamento.go` verifica ticket, recibo, preferência, leitura, vínculo e origem antes do envio. Testes locais de transporte e respostas Expo em `processamento_test.go`.
- C4 · OpenAPI fechado, SQL up/down e cenário HTTP cobrem as operações. O cenário inclui vínculo revogado, transferência de token, publicação privada e baixa de cobrança. Verificações reais de PostgreSQL e HTTP aguardam a integração do coordenador.

## Verificações
- `backend/` · `gofmt -w cmd/api/config.go cmd/avisos internal/avisos` · concluído.
- `backend/` · `go vet ./internal/avisos ./cmd/avisos ./cmd/api` · passou.
- `backend/` · `go test -count=1 ./internal/avisos ./cmd/avisos ./cmd/api` · passou.
- `backend/` · `node --test api/verificar.test.mjs api/contrato.test.mjs` · 12 testes passaram.
- `backend/` · `node --check qa/cenarios/avisos.mjs` e leitura JSON de `api/partes/avisos.json` · passaram.
- Raiz · `node .agents/fluxo.mjs conferir 027` · versão acima.

## Devolução e limites
- Não houve envio externo nem execução Docker. O ensaio SQL e HTTP depende da integração em banco descartável.
- Uma queda após a aceitação pelo Expo e antes do commit pode repetir a entrega. O identificador do aviso acompanha o push para deduplicação no aplicativo.
