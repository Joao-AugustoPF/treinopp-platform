# ENTREGA
Versão 1370ca0a8919b0a4

## Resultado
- R01 · O título agora é um h2 com ID próprio. O botão Fechar é seu irmão no cabeçalho. A janela referencia somente o título.
- R02 · A derivação memoizada calcula cada instante uma vez por alteração de horário ou fuso. Erros ficam no campo correspondente, duração tem formatação própria e payloadAula mantém a validação final. Campos incompletos limpam o valor do formulário e impedem envio.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs` · 16 passaram.
- Raiz · `eslint --max-warnings 0` nos dois TSX · passou após ordenar imports.
- Raiz · `prettier --check` nos dois TSX · passou.
- Raiz · `git status --short` nos caminhos · formulário modificado e horários novo.
- Raiz · `node .agents/fluxo.mjs conferir 073` · versão acima.

## Devolução e limites
- A coordenação verifica no Chromium os nomes acessíveis, teclado e exclusão parcial de uma data, com erro no campo e duração removida. Não iniciei navegador ou build.
