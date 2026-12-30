# APROVADA
Versão 0cdea7597d67dd71

- C1 e C2 · Revisei plano, cópia das condições, filtro do titular, fuso e chave por assinatura e competência. Exercitei o calendário com `go test -overlay` sobre 1.200 competências de uma assinatura iniciada em 31/12/2099. Todas terminaram no último dia de cada mês, inclusive fevereiro de 2100. A competência seguinte foi recusada.
- C3 e C4 · Bloqueio por mensalidade e unicidade de baixa ativa, preservação do estorno, verificação de papéis e registro dos três módulos no mux privado conferidos. A operação é manual.
- Raiz · `pedido 007`, `conferir 007`, inspeção de arquivos novos e diffs do escopo e painel sem alteração. Em `backend/`, `gofmt -l internal/financeiro cmd/api/config.go` sem saída. `go vet` e `go test -count=1` em `./internal/financeiro` e `./cmd/api` passaram. O ensaio concorrente e o binário completo são parte da integração.
