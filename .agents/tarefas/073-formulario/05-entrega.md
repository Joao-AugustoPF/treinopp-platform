# ENTREGA
Versão 2fce27bac889400b

## Resultado
- I04 · Capacidade tem 124 px em xs. O DateTimePicker usa `toolbarFormat: 'DD MMM'` em `slotProps.toolbar` e `diaDaSemanaAula` em `dayOfWeekFormatter`. A função exportada retorna Dom, Seg, Ter, Qua, Qui, Sex e Sáb. A lógica dos horários e os demais estilos permanecem iguais.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs` · 17 passaram.
- Raiz · `eslint --max-warnings 0` nos dois TSX · passou.
- Raiz · `prettier --check` nos dois TSX · passou.
- Raiz · `git status --short` nos caminhos · formulário modificado e horários novo.
- Raiz · `node .agents/fluxo.mjs conferir 073` · versão acima.

## Devolução e limites
- I04 · A coordenação verifica no navegador o encaixe em 320 px e o cabeçalho do calendário móvel.
