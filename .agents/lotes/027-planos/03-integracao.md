# CORRIGIR
Versão 077/02/a7d20e56ec6791f3 078/03/99580179f0cdc285 079/03/5630a1989f49d533
Reabrir 078

## Impedimento

- I03 · 078 · P2 · src/features/caixa/fiscal-view.tsx, filtro Situação. O TextField select usa displayEmpty e renderValue para mostrar Todas com valor vazio. Quando o controle perde foco ou a aba abre, o rótulo cobre a palavra Todas. Visível nas capturas c27financeiro/fiscal-390.png e c27financeiro/fiscal-notas-1440.png. Manter o rótulo flutuante pelo slot de inputLabel do próprio MUI, conferindo que o contorno acompanha o texto. Preservar valor vazio no estado, consulta, opções e renderização. A integração deve testar a distância vertical entre os dois textos ao abrir, ao filtrar e após voltar a Todas e tirar o foco.

## Conferência

I01 e I02 resolvidos. No Chromium os dois primeiros indicadores estão inteiros em 320 e 390 px, e os cinco em 768, 1280 e 1440 px. Coincidem as dimensões das duas telas, inclusive no carregamento. Foco e rolagem por teclado verificados. Na raiz passaram npm run test (171/171), npm run typecheck, npm run icones:check (72), npm run lint, npm run fm:check e npm run build. Em backend passaram os ensaios de produto, navegação, cadastro, permissões, abas, conciliação, formulários, paginação, recuperação de erros, índices, carregamento e temas. A primeira simulação de latência tentou liberar duas vezes uma rota do Playwright. Corrigido o ensaio para atrasar o fetch da página de teste e confirmar o retorno dos dados da API. Repete-se a integração após I03.
