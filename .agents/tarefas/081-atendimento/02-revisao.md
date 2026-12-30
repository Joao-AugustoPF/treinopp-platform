# CORRIGIR
Versão b1d67944d33aec17

## Impedimentos
- R04 · C1 · TS2769 em src/features/automacoes/automacoes-view.tsx:130,577 e regras-view.tsx:135. Mova alignItems, flexWrap, gap e as demais propriedades de estilo do Stack para sx. Não altere as regras de negócio.
## Conferência
R01–R03 atendidos na leitura. Na raiz, 23/23 testes atendimento, automacoes e canais, ESLint --max-warnings 0, Prettier --check e git diff --check passaram. node_modules/.bin/tsc.cmd --noEmit --pretty false falhou. Repita e confirme a ausência de erros no seu escopo.
