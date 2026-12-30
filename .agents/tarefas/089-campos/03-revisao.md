# CORRIGIR
Versão 990fc6d4a16dbf1f

## Impedimentos
- R05 · P1 · C1 · src/components/campos-br/formatacao.ts:24. tsc --noEmit --pretty false retornou TS7023 pela recursão de formatarTelefone. Declare explicitamente o retorno string e confira sem suprimir.
## Conferência
R03/R04 verificados. Repeti 17 testes, ESLint e Prettier com sucesso. O typecheck conjunto falhou como descrito.
