# ENTREGA
Versão a1411f2a674183ee

## Resultado
- I02 · Uso diário ocupa a largura do cartão de IA. Indicadores ficam em linhas no celular e em uma fileira no desktop. Legenda e valor permanecem no mesmo texto, inclusive Limite diário. Métricas opcionais continuam condicionais.
- I02 · Comunidade mantém Nova publicação apenas no cabeçalho. Diálogo de comunicado tem maior largura máxima e ações empilhadas no celular.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/inteligencia.test.mjs qa/painel/comunicacao.test.mjs` · 13 passaram, zero falhas.
- raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` e `node_modules/.bin/prettier.cmd --check` nos três arquivos alterados · passaram.
- raiz · `node .agents/fluxo.mjs conferir 082` · versão acima.

## Limites
- Verificação visual e ensaio conjunto no navegador permanecem com o Codex.
