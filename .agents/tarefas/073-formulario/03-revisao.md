# CORRIGIR
Versão 5251c1d8a7090354

## Impedimentos
- R03 · P2 · C1 · I02 · As mesmas regras longas de contorno e altura de MuiPickersOutlinedInput foram copiadas integralmente da barra para o seletor da janela. Isso deixa duas definições independentes do padrão que o usuário quer unificar. Acordo com 072: exporte de aula-horarios.tsx a função de estilo estiloDataAula(theme: Theme) com as regras do picker da sua versão e minWidth: 0. Use-a como sx do DateTimePicker. 072 usará a mesma função no DatePicker dos filtros. Mantenha o componente e o contrato de dados existentes.

## Conferência
Revisei o diff completo e os dois arquivos. I02 com dimensões, textos e contraste corrigidos, R01 e R02 preservados. Na raiz passaram 17/17 em node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs, ESLint --max-warnings 0 e Prettier --check dos TSX. Repetir verificação após unificar estilos.
