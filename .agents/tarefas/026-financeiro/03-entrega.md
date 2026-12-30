# ENTREGA
Versão e87c66f4459f4eea

## Resultado
- I03 · A barra da tabela de planos oferece ao seletor Duração a largura disponível no celular e largura definida em telas maiores.
- I03 · A grade e as assinaturas exibem 1 mês ou N meses. Datas civis e competências aparecem em formato brasileiro no financeiro. Campos HTML e dados enviados mantêm o formato original. O histórico continua usando horário e fuso da academia.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/financeiro.test.mjs` · 9 passaram, incluindo apresentação de datas, competência e duração.
- Raiz · Prettier e ESLint com `--max-warnings 0` nos TS/TSX de 026 · passaram.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/026.tsbuildinfo` · passou.
- Raiz · `git diff --check` e `git diff --cached --check` no escopo · passaram.

## Limites
- A inspeção visual em 390×844 será repetida pelo coordenador na integração. Usei a captura fornecida para identificar o controle comprimido. Nenhum servidor foi iniciado.
