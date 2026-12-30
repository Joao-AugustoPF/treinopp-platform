# APROVADA
Versão 3ba492b452938c99

- R01 resolvido. Conferi a rejeição de caracteres nulos no filtro, nome, e-mail e descrição antes do SQL e os testes de regressão.
- C1 a C3 · Conferi a transação de associação ao treinador, as restrições compostas de academia, a normalização, a proteção dos dados de contato dos treinadores, os filtros e a devolução de erros. Em `backend/`, `gofmt -l internal/catalogo` sem saída, `go test -count=1 ./internal/catalogo` e `go vet ./internal/catalogo` passaram. O teste com o banco e o controle de acesso das rotas será executado na integração.
