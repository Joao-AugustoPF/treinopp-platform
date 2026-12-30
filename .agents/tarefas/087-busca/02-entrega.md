# ENTREGA
Versão 0ffc7fe6e0b1c194

## Resultado

- I02 · A lista usa altura conforme o conteúdo, limitada a 400 px com rolagem. O estado vazio orienta a buscar outro nome sem repetir a consulta. O campo mantém o texto integral e os atalhos permanecem.
- I02 · Os trechos destacados usam primary.dark no tema claro e primary.light no escuro, com estilos de tema em result-item.tsx.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/navegacao.test.mjs qa/painel/identidade.test.mjs qa/painel/preferencias.test.mjs` · 15 passaram.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` e `node_modules/.bin/prettier.cmd --check` nos dois arquivos alterados · passaram.
- Raiz · `node .agents/fluxo.mjs conferir 087` · versão acima.

## Devolução e limites

- I02 · Corrigida a altura fixa e removida a repetição da consulta. A inspeção visual permanece para a integração em Chromium.
