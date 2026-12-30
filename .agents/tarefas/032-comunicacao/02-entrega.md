# ENTREGA
Versão 3c8a92aafab77310

## Resultado
- P1 · C1 e C4 · O sino, o resumo e a primeira página sem filtros compartilham a mesma consulta de 10 itens. O indicador usa naoLidas e o resumo usa porTipo e total da API. O drawer consulta páginas adicionais ou o filtro lida somente quando solicitados.
- P1 · Os testes simulam 5.000 avisos e comprovam uma única chamada para a primeira página, além de conferir consultas paginadas e filtros de leitura. A tentativa idempotente e os controles de acesso permanecem.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/comunicacao.test.mjs` · 7 testes passaram, com avisos experimentais do Node.
- raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/032.tsbuildinfo` · passou.
- raiz · Prettier e ESLint nos TS/TSX alterados da rodada · passaram.
- raiz · `git diff --check` no escopo 032 · passou, com aviso de conversão futura de finais de linha.
- raiz · `node .agents/fluxo.mjs conferir 032` · versão acima.

## Devolução e limites
- A integração depende dos campos naoLidas e porTipo e do filtro lida previstos pelo coordenador. A interseção com Api['PaginaAvisos'] acompanha o contrato enquanto a tipagem gerada é sincronizada.
