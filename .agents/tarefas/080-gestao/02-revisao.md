# CORRIGIR
Versão 6bb2d643a8ad5645

## Impedimentos
- R04 · C1 · Em src/features/account/perfil-gestao.tsx:373, a conversão de string[][] para tuplas quebra a compilação com TS2352. Use uma declaração de grupos com as const e inferência direta para fields, sem cast das tuplas no map. Preserve o agrupamento.
## Conferência
R01–R03 atendidos na leitura. Na raiz, 16/16 testes gestao e preferencias, ESLint --max-warnings 0, Prettier --check e git diff --check passaram. node_modules/.bin/tsc.cmd --noEmit --pretty false falhou. Repita e confirme a ausência de erros no seu escopo.
