# ENTREGA
Versão 8b506a6ed80c21b2

## Resultado
- R01 · Colagens inequívocas entram sem símbolo ou agrupamento no estado. Texto comum mantém espaços e texto inválido com R$ não duplica o símbolo. Preço revalida na edição e a despesa separa o alerta de valor do erro remoto. Teste puro cobre normalização e formatação.
- R02 · Remover linha ajusta o índice do erro e mudar tipo limpa o erro da linha. Percentuais indicam a faixa. Histórico usa números pt-BR com precisão preservada. Botões de remoção identificam a medida.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/campos-reais.test.mjs qa/painel/planos.test.mjs qa/painel/caixa.test.mjs qa/painel/financeiro.test.mjs qa/painel/treinadores.test.mjs` · 36 testes aprovados.
- raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0` nos cinco arquivos TS/TSX · aprovado.
- raiz · `node node_modules/prettier/bin/prettier.cjs --check` nos seis arquivos · aprovado.
- raiz · UTF-8 estrito, ausência de U+FFFD e `git diff --check` no escopo · aprovados.

## Devolução e limites
- R01 e R02 corrigidos no escopo. Conferência visual dos fluxos permanece na integração do Codex.
