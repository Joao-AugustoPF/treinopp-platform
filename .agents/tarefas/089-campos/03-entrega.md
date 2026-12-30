# ENTREGA
Versão 990fc6d4a16dbf1f

## Resultado
- R03 · normalizarEntradaBR rejeita caracteres incompatíveis e preserva o sinal internacional com espaços. CampoBR ignora entradas inválidas e a consulta exige oito dígitos. Testes cobrem colagem inválida e válida, além de excedentes.
- R04 · CEP e feedback compartilham a linha em telas maiores e ocupam a largura disponível em telas pequenas. Cidade e UF completam a grade. A ação de repetir aparece quando pertinente, e a chave duplicada e o estado de tentativa foram removidos.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/campos-br.test.mjs qa/painel/gestao.test.mjs qa/painel/cadastros.test.mjs` · 17 testes passaram.
- Raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0 src/components/campos-br/*.ts src/components/campos-br/*.tsx src/features/academias/gestao-campos.tsx` · passou.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check src/components/campos-br/*.ts src/components/campos-br/*.tsx src/features/academias/gestao-campos.tsx qa/painel/campos-br.test.mjs` · passou.
- Raiz · leitura UTF-8 estrita dos arquivos modificados · válida, sem U+FFFD.
- Raiz · `node .agents/fluxo.mjs conferir 089` · versão acima.

## Devolução e limites
- R03/R04 · Verificação visual e de interação reservada à integração em Chromium.
