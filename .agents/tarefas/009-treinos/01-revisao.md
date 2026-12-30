# CORRIGIR
Versão 56b892d3de195be7

## Impedimentos

- R01 · P1 · C3 e C4 · `avaliacaoEntrada.validar` aceitou início `2027-01-02T10:00:00+24:00` ou `2027-01-02T10:00:00+03:60` e fim `2027-01-02T14:00:00Z`. Também aceitou `2027-01-02T10:00:00.0000001Z` até `2027-01-02T10:00:00.0000002Z`, que perde a ordem estrita ao converter para microssegundos no banco. Reproduzido nos três casos com `go test -overlay` no método real. Validar fuso e formato RFC3339, normalizar para a precisão do PostgreSQL antes de comparar, responder 400 e cobrir os três casos em testes. Manter horários adjacentes e fusos válidos. Não editar agenda ou web.

## Conferência

A cópia de modelo usa transação com bloqueio de leitura. O registro da série confere a prescrição e a chave única inclui o exercício. Revisei os arquivos novos, a migração, os diffs e o painel. Em `backend/` passaram `gofmt -l internal/treinos`, `go vet ./internal/treinos` e `go test -count=1 -v ./internal/treinos`. A integração em PostgreSQL fica para o conjunto aprovado.
