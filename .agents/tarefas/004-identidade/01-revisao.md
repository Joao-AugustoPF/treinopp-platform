# CORRIGIR
Versão d65e2f854fe285cf

- R01 · P2 · C1 · `cmd/api/main_test.go` em `TestRunStopsOnCancellation` chama run com a configuração da máquina. Reproduzi erro em três segundos com apenas `DATABASE_URL=postgres://invalid.example/test` e `go test -count=1 -run '^TestRunStopsOnCancellation$' ./cmd/api`. Quando as quatro variáveis estiverem definidas, o teste isolado pode até tentar usar o banco do desenvolvedor. Use `t.Setenv` no teste de saúde para limpar as quatro variáveis. Se o processo terminar antes da primeira resposta, leia o erro de startup no canal em vez de esperar até o fim do prazo. Confira se o GET realmente retorna 200.
- As demais verificações passaram. Repeti formatação, vet, testes de acesso, transporte e servidor, `go mod verify`, `go mod tidy -diff` e build. Assinatura, issuer, audience, expiração, tipo e subject são validados. Configuração parcial é corretamente recusada na aplicação, preserve esse comportamento.
