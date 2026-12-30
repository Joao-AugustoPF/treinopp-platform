# ENTREGA
Versão 70f0fe2d34eb8b69

## Resultado
- I03 · O rótulo Situação permanece flutuante pelo slot inputLabel do MUI. A opção Todas, o estado e a consulta foram preservados.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/caixa.test.mjs qa/painel/financeiro.test.mjs` · 17 passaram.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0 src/features/caixa/caixa-view.tsx src/features/caixa/fiscal-view.tsx src/features/financeiro/controle-academia.tsx` · passou.
- Raiz · `node_modules/.bin/prettier.cmd --check src/features/caixa/caixa-view.tsx src/features/caixa/fiscal-view.tsx src/features/financeiro/controle-academia.tsx qa/painel/caixa.test.mjs` · passou.
- Raiz · `git diff --check -- src/features/caixa src/features/financeiro/controle-academia.tsx qa/painel/caixa.test.mjs` · sem saída.
- Raiz · `node .agents/fluxo.mjs conferir 078` · versão acima.

## Devolução e limites
- Conferência visual do contorno e do rótulo permanece na integração. Não executei navegador ou build.
