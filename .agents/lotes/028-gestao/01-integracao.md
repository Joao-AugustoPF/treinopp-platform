# CORRIGIR
Versão 080/03/fc8a7dcbec1b1faf 081/03/0a4d4f38455507a2 082/02/9ab7e0715bbca9a3
Reabrir 080 082

## Impedimentos
- I01 · 080 · A 320 px o rótulo Pesquisar treinador disponível é truncado no convite. Torne o rótulo visível por inteiro por meio de um rótulo sucinto e acessível, mantenha pesquisa e seleção e evite a paginação 0–0 sem resultados.
- I02 · 082 · A 390 px a cota se quebra deixando o valor e o separador isolados e o terceiro indicador sozinho. Distribua o bloco de IA, sem limitar o miolo a 800px em um card maior. Prefira uma seção de uso diário com linhas completas em telas pequenas, uma fileira no desktop e destaque de títulos e totais. Preserve o texto pesquisável por produto.mjs, métricas opcionais e sem dados inventados. Remova a duplicação de Nova publicação no estado vazio da Comunidade mantendo a ação no cabeçalho. Na confirmação de comunicado a 320 px o botão quebra em duas linhas, adapte as ações.
## Conferência
Na raiz passaram npm run test (171/171), typecheck, icones:check (72), lint, fm:check e build. Em backend/ passaram node --experimental-strip-types qa/navegador/produto.mjs e atendimento.mjs. Em Chromium com comPainel e dados temporários, o roteiro aGestTelas conferiu 14 rotas a 320, 390, 768 e 1440 px sem estouro da página. aGestFlow salvou preferências e conferiu convite, publicação, revisão e cancelamento de comunicado, tema escuro e acesso negado à recepção na IA. Os problemas visuais acima impedem o fechamento.
