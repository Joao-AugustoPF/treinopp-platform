# ENTREGA
Versão d8565a500d786ce4

## Resultado
- C1 · Produtos, ajustes auditáveis, movimentações e vendas com preço histórico em backend/internal/loja. Transações bloqueiam o saldo e as chaves de idempotência são vinculadas à academia, ao autor e ao conteúdo. Estorno repõe uma vez. A migração 043 publica central_vendas. O cenário backend/qa/cenarios/loja.mjs cobre concorrência, repetição, saldo insuficiente e isolamento.
- C2 · Comissões em pontos-base sobre vendas e pagamentos existentes, com destinatários validados, limite acumulado, estornos derivados da origem e acerto interno confirmado. O cenário cobre atribuição, repetição, totais, permissões e estorno.
- C3 · LojaCentral oferece estoque, vendas e comissões com seletores da equipe, datas no fuso da academia e campos monetários brasileiros. qa/painel/loja.test.mjs verifica conversões e filtros.

## Verificações
- backend/ · go test -count=1 ./internal/loja · passou.
- backend/ · node --check qa/cenarios/loja.mjs · passou.
- raiz · node --experimental-transform-types --test qa/painel/loja.test.mjs · 3 testes passaram, com avisos experimentais do Node.
- raiz · ESLint e Prettier nos arquivos próprios de src/features/central/loja · passaram. Prettier também conferiu o cenário e o teste de painel.
- raiz · tsc --noEmit --incremental false · não apontou erros da loja. Houve erros em arquivos de gestão compartilhados durante a implementação.

## Devolução e limites
- A integração com PostgreSQL e o teste visual da central cabem ao Codex. O cenário de loja foi preparado para a verificação conjunta. O acerto é um registro interno sem repasse financeiro.
