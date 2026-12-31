# CORRIGIR
Versão d8565a500d786ce4

## Impedimentos
- R01 · P1 · C2 e C3 · pessoas.tsx e useEquipeLoja
  - /equipe usa vinculos com usuario_id. Um treinador cadastrado sem conta, como o criado no cenário da loja, pode ser comissionado na API mas não aparece nos seletores da interface. Oferecer os treinadores ativos de /treinadores independentemente da conta vinculada, inclusive na venda e no filtro, mantendo vendedores restritos à equipe com admin ou recepção. Cobrir com teste.
- R02 · P1 · C2 e C3 · estoque.tsx, comissoes.tsx
  - Confirmar estorno sem motivo não dá resposta. Uma comissão de pagamento com percentual zero pode ser enviada e resulta em 409 sem orientação. Datas inválidas podem deixar a listagem de comissões anterior na tela. Validar os controles, bloquear ações inválidas e indicar o motivo no próprio formulário. Na busca de produtos, o servidor mede bytes e aceita menos caracteres acentuados que o cadastro. Usar runas e cobrir.
- R03 · P2 · C3 · comissoes.tsx e estoque.tsx
  - A entrada em Comissões varre todo o histórico de vendas e pagamentos com pages em todas as revalidações. Usar o endpoint paginado apenas da origem em uso e disponibilizar navegação. Evitar uma coluna de campos ocupando toda a largura no desktop. Agrupar em grade responsiva com ações próximas dos campos, uma seção compartilhada e indicadores ou rótulos visuais para os estados. Preservar os textos dos campos e botões para o teste Playwright.

## Conferência
- Conferi versão, implementação e migração corrigida. Em backend gofmt -l internal/loja sem saída, go test -count=1 ./internal/loja passou. Na raiz node --check backend/qa/cenarios/loja.mjs, node --experimental-transform-types --test qa/painel/loja.test.mjs, ESLint e Prettier dos TS passaram. Executei o cenário da loja em PostgreSQL descartável, incluindo disputa pela última unidade, soma dos percentuais e estornos. O cenário comprova a atribuição na API para o treinador de R01.
