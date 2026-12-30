# CORRIGIR
Versão 068/01/342448af074a6e43 069/02/8ebf72b7191441e5 070/01/362238e241bc92a1
Reabrir 068

## Impedimento de integração
- I01 · P2 · 068 C1. Em 390 px a aba ao lado de Modelos corta “Treinos de alunos” no fim da área de rolagem. O espaçamento do tema entre abas soma aos 16 px de recuo de cada lado. Na captura escura a aba ativa aparece no azul de tema claro #1c5ebe sobre #141a21, perto de 2,83 para 1 de contraste. O modo das variáveis CSS mudou, mas a condição JS baseada em theme.palette.mode não acompanhou. Manter rolagem e teclado, reduzir os recuos horizontais e o espaço entre abas em telas estreitas para exibir duas inteiras, sem excessos no desktop. Usar seletor CSS do tema escuro com #78adff, aplicado ao texto e indicador. Não alterar o restante do layout. Verificar no navegador após nova entrega.

## Conferência
- Na raiz `npm run test` aprovou 151 casos. Typecheck, build, lint, fm:check e icones:check passaram, assim como os oito testes do fluxo. O roteiro `node --experimental-strip-types qa/navegador/treinos.mjs` passou em backend/. Conferi os dois temas e as larguras 390 e 1440 em bancos descartáveis com Chromium. A primeira execução do ensaio adicional tentou criar outra aba no contexto de página única. Repeti em um contexto independente e a simulação de falha 503, retentativa e fechamento passou. Preferências antigas, Inter, navegação, edição, persistência e filtros passaram. Reabrir apenas a entrada de Treinos.
