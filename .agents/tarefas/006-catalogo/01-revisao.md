# CORRIGIR
Versão 351747be727363c8

## Impedimentos
- R01 · P2 · C2 e C3 · `nomeValido` em catalogo.go valida somente o comprimento. Nome ou descrição contendo o caractere nulo em JSON e filtro `q=%00` em listas.go alcançam a camada SQL. PostgreSQL não armazena esse caractere em texto, o que transforma uma entrada inválida em erro 500. Recuse NUL antes da consulta com HTTP 400 e inclua casos de regressão nos validadores e no filtro. Preserve os demais comportamentos e não amplie o escopo.

## Conferência
- Em `backend/`, `gofmt -l internal/catalogo` sem alterações, `go test -count=1 ./internal/catalogo` e `go vet ./internal/catalogo` passaram. Conferidos o vínculo transacional do treinador, restrições e omissão de e-mail para alunos.
