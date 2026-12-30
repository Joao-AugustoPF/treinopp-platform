# APROVADA
Versão b1b39d963726a140

- I01 · Correção aceita para nova integração. Li a entrega, o escopo e o teste adicional. A chamada de reabertura por webhook conserva a atribuição manual apenas com vínculo válido e disponibilidade confirmada sob bloqueio. A reabertura solicitada na tela envia responsável nulo para a distribuição. Os testes distinguem essas duas ações e o atendente indisponível. O cenário original de opt-out permanece intacto.
- Na raiz, conferência de escopo e diffs sem erros. Em backend/, gofmt -l dos arquivos próprios, go vet ./internal/whatsapp, go test -count=1 ./internal/whatsapp, repetição dirigida com -count=3, node --check e parse do contrato passaram. Manter as verificações anteriores de C1 a C4 e repetir a suíte inteira com PostgreSQL.
