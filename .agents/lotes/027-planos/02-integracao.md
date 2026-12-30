# CORRIGIR
Versão 077/02/a7d20e56ec6791f3 078/03/99580179f0cdc285 079/01/bd03ae6dacc70114
Reabrir 079

## Impedimentos

- I02 · 079 · P2 · C1 · src/components/indicadores/indicador.tsx e barra-indicadores.tsx. A largura fixa mínima de 200 px deixa o quinto total (Bloqueados ou Erro) fora do campo visível num desktop comum de 1280 px, mesmo havendo 900 px úteis. A 390 px o segundo rótulo de Avisos e a contagem de Ativos ficam parcialmente visíveis. A rolagem recupera o texto, mas o corte na posição inicial é evitável. Aproveitar a largura útil de ambas as barras com colunas iguais responsivas. Em 1280 e 1440 px com a sidebar aberta deixar os cinco itens inteiros. Em 320 e 390 px mostrar pelo menos dois itens completos com a mesma composição nas duas telas, mantendo o restante acessível. Preservar o padrão do Minimal.cc e evitar ajustes por título, valores fixos por tela e JS de medição. Conferir também 768 px, foco, zero e textos longos.

## Conferência

I01 resolvido. Na raiz passaram npm run test (171/171), npm run typecheck, npm run icones:check (72), npm run lint, npm run fm:check e npm run build. Em backend passaram qa/navegador/produto.mjs e navegacao.mjs no Chromium com banco descartável e provedores simulados. Em comPainel passaram também os ensaios de cadastro, permissões, troca de espaço, busca, filtros, paginação, temas, falhas, indicadores, despesas, abas e Fiscal. As medidas coincidem entre Alunos e Avisos em todas as larguras. Capturas de bc27barras evidenciam I02 na posição inicial. Nova integração após a revisão do ajuste.
