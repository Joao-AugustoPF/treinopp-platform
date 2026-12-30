# APROVADA
Versão 441bc054e1d427a0

## Conferência
- R01 resolvido. Verifiquei a guarda de papel e duplicidade compartilhada por ação, botão e ficha. Com papel SUPPORT ou exercício já adicionado, o callback não é oferecido ou é desabilitado. Na seleção não há editar. A mídia continua passando por videoPrivadoId e pela academia.
- R02 resolvido. Removidos os helpers órfãos. O ensaio em painel.cjs passa a conferir o título exato do exercício e uma única gaveta, o fechamento, crédito, erro/retentativa e duas larguras. Busca e filtro continuam no servidor antes da paginação.
- R03 resolvido. Ação de remover filtros sem seta coberta, lista alinhada, quebra de nome longo e ação principal comum da ficha. Li a versão, os dois diffs, os nove arquivos da alteração e a integração da seleção com prescricao-form.tsx.
- Na raiz `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs` passou 11 casos. `node --check backend/qa/navegador/painel.cjs`, ESLint sem avisos, Prettier no escopo e TypeScript com cache próprio passaram. Chromium pendente da integração.
