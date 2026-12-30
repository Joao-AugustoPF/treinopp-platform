# ENTREGA
Versão 2d9f7e841e5485f4

## Resultado

- C1 · `progress-bar.tsx` usa um único ouvinte delegado, removido na desmontagem. O progresso termina na mudança de caminho ou consulta e após 8 segundos se a navegação não concluir. `navigation.ts` decide quais cliques iniciam o progresso.
- C2 · Os botões têm nomes acessíveis em português. Os menus vertical, mini e horizontal mantêm o estado durante interação e fecham ou ajustam a expansão ao mudar de rota. Os menus suspensos aceitam teclado e fecham também na mudança de consulta. A busca preserva o atalho e recebe nome acessível no diálogo.
- C3 · `qa/painel/navegacao.test.mjs` cobre destinos internos e externos, alvos, modificadores, download, mesma página, consulta, fragmento e encerramento por cancelamento.

## Verificações

- Raiz, Node 22.14.0 · `node --experimental-transform-types --test qa/painel/navegacao.test.mjs` · 4 testes passaram. Antes da implementação, a execução falhou pela ausência do helper.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check` nos arquivos TS/TSX alterados e no teste · todos formatados.
- Raiz · `node node_modules/eslint/bin/eslint.js src/components/nav-section src/components/progress-bar src/layouts/dashboard/nav-mobile.tsx src/layouts/components/menu-button.tsx src/layouts/components/nav-toggle-button.tsx src/layouts/components/searchbar --max-warnings 0` · zero erros e avisos.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/038.tsbuildinfo` · passou na execução final. Uma execução anterior apontou erro em `src/components/data-grid/data-grid.tsx`, resolvido fora deste escopo antes da repetição.
- Raiz · `node .agents/fluxo.mjs conferir 038` · versão acima. `git diff --check` e `git diff --cached --check` nos caminhos da ficha passaram.

## Devolução e limites

- A comparação visual em Chromium no desktop e em 390 px fica para a integração do lote, conforme o acordo. Não foram iniciados servidores.
