# ENTREGA
Versão 307f800ddae031e2

## Resultado
- R01 · Seleção de IA rejeita exercício sem ficha MoveKit e explica a restrição no catálogo. O seletor manual permanece inalterado. Teste cobre exercícios próprios e MoveKit.
- R02 · Durante a prévia, os parâmetros e a geração ficam ocultos. A geração também verifica o estado de revisão. Descartar libera os parâmetros. Aplicar mantém a confirmação existente. Teste cobre revisão e operação em curso.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/inteligencia.test.mjs · 4 testes passaram.
- Raiz · node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/059.tsbuildinfo · saída 0 com mutex.
- Raiz · node node_modules/eslint/bin/eslint.js nos dois arquivos TS/TSX alterados · saída 0 com mutex após correção de importação.
- Raiz · node node_modules/prettier/bin/prettier.cjs --write nos arquivos alterados · concluído.
- Raiz · node .agents/fluxo.mjs conferir 059 · versão acima.

## Devolução e limites
- R01 e R02 corrigidos. Ensaio de navegador permanece com o coordenador.
