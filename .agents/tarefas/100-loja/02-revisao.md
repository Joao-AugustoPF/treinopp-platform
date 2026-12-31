# APROVADA
Versão a17d33d4f6f9cbe6

## Aceite individual
- R01 resolvido. O seletor de treinador inclui profissionais cadastrados sem login. No Chromium selecionei uma treinadora sem conta e um vendedor da equipe, registrei a venda e atribuí duas comissões.
- R02 resolvido. A UTF-8 é medida em runas para a busca, o formulário valida o motivo do estorno, bloqueia percentual zero e oculta a consulta no período inválido. Conferi em código e nos testes de regra.
- R03 resolvido. Comissões consulta só a origem selecionada e pagina os registros. A grade usa componentes compartilhados. O mutate do provedor SWR atualiza o saldo sem recarregar. Na aplicação compilada o saldo foi de três para um e voltou a três no estorno, com acerto interno confirmado. Telas verificadas a 390 e 1440 px.
- Conferi migrações, cenários, escopo de acesso, contrato, código e versão. Índice sem alteração. Repeti gofmt -l internal/loja e go test -count=1 ./internal/loja em backend. Na raiz node --check backend/qa/cenarios/loja.mjs, node --experimental-transform-types --test qa/painel/loja.test.mjs (5 testes), ESLint e Prettier nos TS/TSX. Todos passaram. O cenário individual com PostgreSQL descartável e contrato verificado cobriu concorrência, chave repetida, saldo, estornos e atribuição por pagamento e por venda.
- Uma venda contém um produto e sua quantidade. Acerto é um registro da equipe, sem transferência de dinheiro.
