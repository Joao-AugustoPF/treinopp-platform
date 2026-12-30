# CORRIGIR
Versão 051/01/633bd24260aa79c6 052/01/2f944671baf0d7c7 053/02/72f20d862fd81366
Reabrir 051

- I01 · 051 · C2/C3 · `backend/qa/cenarios/evolution.mjs:90` recebeu 401, esperado 409 ao abrir o mesmo telefone em outro espaço. A assinatura é válida, o conflito é de unicidade. `receberEvolution` transforma todos os errConflito da sincronização em 401. Distinga instância inativa ou de outro espaço de disputa de telefone. Preserve 401 em eventos sem vínculo e 409 nos conflitos de número. Cubra também connection.update após logout.
- Rodei o roteiro completo em backend. npm ci da API, gofmt, módulos, vet, testes, build e testes Node passaram. node qa/testar.mjs interrompido no cenário Evolution. O banco temporário foi removido. Repetirei após ajuste.
