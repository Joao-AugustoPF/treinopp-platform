# ENTREGA
Versão cdefea679e8d0399

## Resultado
- R01 · `TestRunStopsOnCancellation` limpa as quatro variáveis com `t.Setenv`, informa imediatamente falhas de inicialização pelo canal e confere HTTP 200.

## Verificações
- `backend/` · `go test -count=1 -run '^TestRunStopsOnCancellation$' ./cmd/api` com DATABASE_URL parcial inválida · passou.
- `backend/` · `go test -count=1 ./cmd/api ./internal/httpapi ./internal/acesso ./internal/web` com as quatro variáveis inválidas definidas · passou.
- `backend/` · `go vet ./cmd/api ./internal/httpapi ./internal/acesso ./internal/web`, `go mod verify`, `go mod tidy -diff`, `go build ./...` · código 0.
- `backend/` · `gofmt -l cmd/api`, `gofmt -l internal/httpapi`, `gofmt -l internal/acesso`, `gofmt -l internal/web` · sem saída.
- Raiz · `node .agents/fluxo.mjs conferir 004` · versão cdefea679e8d0399.
