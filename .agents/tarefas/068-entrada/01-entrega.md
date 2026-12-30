# ENTREGA
Versão 342448af074a6e43

## Resultado

- C1 · Abas com intervalo de 8 px, primeira aba sem recuo, indicador azul por modo e rolagem preservada. Modelos continua inicial e o atalho usa link azul com seta. Conferência visual em desktop e celular fica para a integração.
- C2 · Busca mantém o campo visível e apresenta um único estado vazio específico, inclusive para nome sem resultado. Erro e retentativa permanecem. Paginação aparece apenas quando há mais de uma página. Após seleção, o nome identifica a lista e a ausência de treinos tem mensagem própria. Regras de papel e atribuição preservadas.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/equipamentos.test.mjs` · 15 passaram, com avisos experimentais do Node.
- Raiz · `npx eslint src/features/treinos/treinos-lista.tsx --max-warnings 0` · passou após ajuste da ordem dos imports.
- Raiz · `npx prettier --check src/features/treinos/treinos-lista.tsx` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 068` e `node .agents/fluxo.mjs pedido 068` · versão acima e escopo conferidos.

## Devolução e limites

- Sem alteração de dados ou serviços. A comparação visual e o TSC completo dependem da integração pela coordenação. Os testes existentes cobrem regras de consulta e atribuição, sem verificação visual automatizada nesta entrega.
