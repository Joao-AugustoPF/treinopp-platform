# ENTREGA
Versão 815baeb2ac41ce99

## Resultado
- C1 · A tabela permanece no desktop. Abaixo de 900 px, a lista usa cartões em uma coluna com nome, identificadores, músculos, dificuldade, ficha e ações permitidas. Só uma apresentação é montada. O botão associa a ficha por `aria-controls` e informa a expansão. O teste de estado e ações está em `qa/painel/biblioteca.test.mjs`.
- C2 · A busca e os filtros continuam paginados pela API. A ficha preserva descrição, sinônimos, músculos, equipamentos e movimentos. O vídeo só é solicitado após abrir, com academia e ID válidos, pela ponte de mídia privada. A paginação tem rótulos em português. Os testes cobrem consultas e recusa de links externos ou de outro arquivo.
- C3 · A lista, a ficha, o formulário e a paginação foram separados em `src/features/treinos/biblioteca/`. Os testes exercitam seleção, acessibilidade e permissões sem inspecionar código-fonte.

## Verificações
- Raiz · Node 22 · `node --experimental-transform-types --test qa/painel/biblioteca.test.mjs qa/painel/treinos.test.mjs` · 11 passaram.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check src/features/treinos/catalogo.tsx "src/features/treinos/biblioteca/*.{ts,tsx}" qa/painel/biblioteca.test.mjs` · passou.
- Raiz · `node node_modules/eslint/bin/eslint.js src/features/treinos/catalogo.tsx "src/features/treinos/biblioteca/*.{ts,tsx}" --max-warnings 0` · passou.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/039.tsbuildinfo` · passou na última execução. A primeira apresentou erros fora do escopo em data-grid e navegação, ausentes na repetição.
- Raiz · `git diff` e `git diff --cached` nos caminhos da ficha · sem saída. Os arquivos são novos e foram lidos integralmente após a formatação.

## Devolução e limites
- Comparação pelo código · a tabela original mantém as quatro colunas no desktop. Em 390 px, a tabela anterior cede lugar a cartões com quebra de texto, ações e detalhe. A confirmação visual no navegador fica para a integração do coordenador, conforme a ficha. Nenhum servidor foi iniciado.
- Os dados e a autorização de mídia dependem da API existente. Não foram solicitadas mídias do MoveKit nem páginas adicionais do catálogo.
