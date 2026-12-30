# APROVADA
Versão 8ebf72b7191441e5

## Conferência
- R01 resolvido. Conferi com Node a leitura UTF-8 dos três arquivos, sem U+FFFD. O texto exibe 1 exercício e usa exercícios nos demais casos, preservando o botão para filtrar a biblioteca.
- C1 e C2 · Conferi a versão, os arquivos, diffs do Git e os conteúdos de partida. As ações principais, secundárias e o nome usam estilos diferentes, os totais permanecem interativos, a miniatura de relacionados tem opção para omitir equipamento e as ações da grade se alinham mesmo com nomes em mais de uma linha. Os estilos selecionados têm variantes claras e escuras.
- Na raiz, `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/equipamentos.test.mjs` aprovou 15 testes. ESLint com --max-warnings 0 e Prettier --check nos três caminhos passaram. Navegador e TSC ficam para integração.
