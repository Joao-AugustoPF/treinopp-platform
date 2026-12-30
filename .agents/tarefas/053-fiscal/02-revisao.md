# APROVADA
Versão 72f20d862fd81366

- C1 a C3 e R01 · Revisei a comparação do perfil por ambiente, série normalizada e documento. A divergência mantém as notas vinculadas ao perfil original e agora aparece no contrato como `requerReativacao`. Teste Go e cenário de troca de série incluídos. Conferi migração, fila, DTOs e reprocessamento. Não há chamada fiscal no recebimento de pagamento.
- Conferi índice e diffs na raiz. Em `backend` passaram gofmt -l, go vet, go test -count=1 e -count=3 de ./internal/fiscal, node --check qa/cenarios/fiscal.mjs e JSON.parse do contrato.
- Estorno, concorrência e retomada depois de perda da resposta serão exercitados em PostgreSQL. O ensaio local não certifica aceitação fiscal pela SEFIN.
