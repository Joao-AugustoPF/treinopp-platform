# CORRIGIR
Versão ebbac641e2834692

## Impedimentos
- R01 · P1 · C1/C2 · `internal/fiscal/http.go` em `lerConfiguracao` marca ativa e disponível no novo ambiente se a série, ambiente ou emissor for alterado em disco, mas os próximos pagamentos entram na fila da configuração anterior e ficam bloqueados por `assumir`. Não há sinal para o administrador reativar no ambiente certo. Mostre explicitamente que precisa de nova ativação por divergência, sem revelar o documento (por exemplo `requerReativacao` booleano no contrato e na resposta). Preserve o bloqueio seguro das antigas. Cubra com cenário que muda a série na configuração persistida usando SQL da QA, lê o aviso e salva de novo. Atualize as asserções integrais e informe o campo. Aproveite para corrigir “reprocese” em `orientacao`.

## Conferência
- Li migrações, rotas, fila, testes, contrato e cenário. Proteção contra duplicidade, revisão de estorno e consulta da DPS coerentes. Na raiz conferi diff e índice. Em `backend` gofmt -l, go vet, go test -count=1 e -count=3 de ./internal/fiscal, node --check qa/cenarios/fiscal.mjs e JSON.parse do contrato passaram. PostgreSQL na integração.
