# APROVADA
Versão 70f0fe2d34eb8b69

## Conferência

I03 atendido na revisão. O rótulo do seletor Situação é flutuante também com valor vazio. O TextField mantém displayEmpty, a tradução Todas e os demais filtros e usa o mesmo estado para a abertura do contorno. I01, R01 e R02 continuam resolvidos.

Na raiz, node --experimental-transform-types --test qa/painel/caixa.test.mjs qa/painel/financeiro.test.mjs passou 17/17. ESLint com --max-warnings 0, Prettier --check e git diff --check passaram. Medir a separação entre rótulo e valor em cada largura e após trocar o filtro na integração.
