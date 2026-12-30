# ENTREGA
Versão 2863b460892b870e

## Resultado
- C1 · Planos têm consulta, atualização, desativação, filtros e valores inteiros. A criação de assinatura exige plano ativo e copia nome, duração, valor e condições.
- C2 · Histórico paginado inclui fim civil e estado ativo no fuso da academia. Cancelamento preserva cobranças e impede competências seguintes. Restrições e bloqueio por aluno evitam assinaturas concorrentes. A geração individual e em lote é repetível.
- C3 · Baixa e estorno manuais registram autor, instante e motivo. A equipe financeira vê os dados de auditoria. A origem online impede estorno manual. A migração reserva provedor, conta e referência externas para a integração futura.
- C4 · Testes Go validam entradas e resposta de plano. O cenário `qa/cenarios/assinaturas.mjs` cobre operações, isolamento, histórico, disputas, reabertura de baixa e origem online.

## Verificações
- `backend/` · `gofmt -l internal/financeiro` · sem saída.
- `backend/` · `go vet ./internal/financeiro` · código 0.
- `backend/` · `go test -count=1 ./internal/financeiro` · passou.
- `backend/` · leitura de `api/partes/financeiro.json` com `JSON.parse` · JSON válido.
- `backend/` · `node --check qa/cenarios/assinaturas.mjs` · código 0.
- Raiz · `node .agents/fluxo.mjs conferir 018` · versão acima e escopo listado.

## Limites
- A integração do lote deve executar a migração reversível, o cenário HTTP e as disputas contra PostgreSQL isolado. Nenhum banco foi alterado nesta entrega.
- Registros anteriores à migração podem não ter autor de baixa ou estorno. A migração preserva essa ausência sem atribuir identidade fictícia.
