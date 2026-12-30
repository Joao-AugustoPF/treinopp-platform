# ENTREGA
Versão 9e8c9ceaff0e38b7

## Resultado
- C1 · `data-grid.tsx` controla seleção, paginação, ordenação e filtros sem repassar o hook ao DOM. Removidas as barras duplicadas e as referências ao `GridToolbar`. A ação Visualizar usa `GridActionsCellItem` com `RouterLink`.
- C2 · Busca de aluno tem rótulo acessível. Os três painéis de filtros têm grupos e botões identificados, largura adaptável e limpeza funcional. Os seletores de ordenação de alunos e planos acompanham a direção do cabeçalho.
- C3 · `tabela.ts` reinicia a página em mudanças de critérios, ordenação, filtros e tamanho, preservando a navegação válida. `qa/painel/tabela.test.mjs` cobre avanço, retorno, mudanças sem efeito e seleção.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/tabela.test.mjs` · 3 testes aprovados. Node emitiu avisos sobre a transformação experimental e a detecção de módulos.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/037.tsbuildinfo` · aprovado. A propriedade incompatível `checkboxSelectionVisibleOnly` foi removida após a primeira execução e a verificação passou.
- Raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0 @arquivos` e `node node_modules/prettier/bin/prettier.cjs --check @arquivos` · aprovados nos 16 arquivos TS/TSX alterados.
- Raiz · `node scripts/icones.mjs --check` · 46 ícones conferidos. `git diff --check` nos arquivos alterados · aprovado. Diff do índice sem alterações no escopo.
- Raiz · `node .agents/fluxo.mjs conferir 037` · versão acima.

## Devolução e limites
- A comparação visual em desktop e 390 px fica para a integração do lote, conforme o acordo. Não foram iniciados servidores nem executado navegador nesta entrega.
