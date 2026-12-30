# APROVADA
Versão fdf2136ecd8ac938

- C1 a C4 · Conferi transações, restrição de e-mail por academia, filtro literal antes da paginação, contagem com leitura consistente, bloqueio do aluno antes da aceitação, armazenamento do resumo e rejeição de vínculos revogados.
- `gofmt -l internal/cadastro` sem saída, `go vet ./internal/cadastro` e `go test -count=1 ./internal/cadastro` passaram em backend. Os testes cobrem normalização, data civil no fuso, parâmetros inválidos, uso de identidade e erro de conflito. A corrida por um convite real e a paginação serão repetidas no teste do lote.
