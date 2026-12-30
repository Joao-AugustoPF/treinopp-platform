# ENTREGA
Versão ce31823c539e4e82

## Resultado
- I01 · AuthSplitLayout aplica primary.light aos links textuais MUI no conteúdo em modo escuro e oferece contorno de foco visível. Os estilos dos slots continuam com precedência.
- C2 · Contraste calculado entre #6AB4E5 e #141A21 de 7,73:1, acima de 4,5:1.

## Verificações
- Raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0 src/layouts/auth-split/layout.tsx` · passou.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check src/layouts/auth-split/layout.tsx` · passou.
- Raiz · `node --experimental-transform-types --test qa/painel/identidade.test.mjs qa/painel/sessao.test.mjs qa/painel/preferencias.test.mjs` · 21 passaram.
- Raiz · `node .agents/fluxo.mjs conferir 088` · versão acima.

## Limites
- A inspeção visual em Chromium fica para a integração.
