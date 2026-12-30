# ENTREGA
Versão 9ab7e0715bbca9a3

## Resultado
- R01 · Título padronizado como Inteligência artificial. Cotas, consumo e limite usam cartões compactos com texto único por valor. Limite diário e número ficam no mesmo Typography, compatível com /Limite diário.*3/ de produto.mjs. Removidas caixas contornadas e a repetição do provedor.
- R02 · Estados vazios de comunidade, avisos e histórico usam EmptyContent com orientação. Busca recebe ícone, ações de lista e moderação usam ícones locais e o seletor de imagem mantém acesso por teclado com indicação de foco. ResumoAvisos permanece intacto.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/inteligencia.test.mjs qa/painel/comunicacao.test.mjs` · 13 passaram, zero falhas.
- raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` e `node_modules/.bin/prettier.cmd --check` nos sete arquivos alterados · passaram.
- raiz · `node .agents/fluxo.mjs conferir 082` · versão acima.

## Limites
- O seletor foi conferido no código e no texto renderizado previsto pelo componente. A validação no navegador permanece com o Codex.
