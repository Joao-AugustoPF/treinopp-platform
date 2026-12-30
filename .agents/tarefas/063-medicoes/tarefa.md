# 063 · Reproduzir a série completa de navegação

Leia o [acordo comum](../../lotes/022-navegacao/integracao.md). Escopo exclusivo de escrita em `backend/qa/navegador/navegacao.mjs`.

- C1 · Permita reproduzir as nove revisitas da medição com um segundo argumento opcional de linha de comando, após `dev`, `preparado` ou `producao`. Omitir continua com três revisitas. Aceite somente uma contagem inteira decimal de 1 a 30. Rejeite entradas inválidas antes de iniciar a pilha. Verifique uma entrada inválida. Preserve o roteiro, a primeira visita em separado, os marcadores de conteúdo, as métricas, a checagem da URL e os dois formulários.
- C2 · Calcule a mediana de cada métrica sobre todas as revisitas com medida válida para aquela rota. Para uma quantidade par use média dos dois centrais. Para RSC ausente mantenha nulo na amostra, sem incluir como zero na mediana, e mediana nula se não há resposta medida. Evite confundir pré-busca anterior ao clique com RSC solicitado pelo clique. Conserve o formato de saída. Priorize simplicidade e remova campos de coleta que não são usados. Não altere a instrumentação do app.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 063` e `node .agents/fluxo.mjs conferir 063` na raiz.
