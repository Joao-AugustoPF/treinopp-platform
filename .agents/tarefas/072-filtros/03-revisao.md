# CORRIGIR
Versão 285dc93f3dac7ae2

## Impedimentos
- R03 · P2 · C1 · I01 · No comentário de dataCivil em aula-list-view.tsx há um U+FFFD no meio da palavra padrões. Remover o comentário corrompido ou corrigir em UTF-8. Os limites 1900 e 2099 foram conferidos em LocalizationProvider.mjs do MUI.
- R04 · P2 · C1 e C2 · Existe agora uma segunda cópia integral dos seletores e do estilo de data em aula-horarios.tsx. Acordei com 073 uma função de estilo compartilhada. Importe estiloDataAula de ./aula-horarios e aplique ao DatePicker via sx. Remova os seletores duplicados da barra e mantenha a altura de 56 dos campos comuns, grade e limpeza. 073 fará a exportação.

## Conferência
I01 com estado Dayjs único e derivação válida, clearText, dimensões e R01 e R02 preservados. Revisei os arquivos e o diff. Na raiz passaram 17/17 em node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs, ESLint --max-warnings 0 e Prettier --check dos arquivos, 69 ícones com node scripts/icones.mjs --check. Testaremos a edição parcial novamente após congelamento.
