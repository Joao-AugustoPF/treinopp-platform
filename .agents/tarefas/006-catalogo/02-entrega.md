# ENTREGA
Versão 3ba492b452938c99

## Resultado
- R01 · Nome, descrição, e-mail e filtro recusam NUL antes do SQL. O filtro inválido responde 400. Testes de regressão reproduziram a aceitação indevida antes da correção.

## Verificações
- backend/ · `go test -count=1 ./internal/catalogo` · saída 1 antes da correção, com falhas de nome e filtro.
- backend/ · `gofmt -l internal/catalogo` · saída 0, sem arquivos.
- backend/ · `go test -count=1 ./internal/catalogo` · saída 0 após correção.
- backend/ · `go vet ./internal/catalogo` · saída 0.
- raiz · `node .agents/fluxo.mjs conferir 006` · saída 0.

## Devolução e limites
- Ensaio HTTP com PostgreSQL permanece para a integração.
