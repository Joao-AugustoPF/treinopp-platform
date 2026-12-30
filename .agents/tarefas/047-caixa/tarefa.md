# 047 · Fluxo de caixa mensal e despesas

Leia o [acordo comum](../../lotes/016-personal/integracao.md). Escopo exclusivo de escrita em `backend/internal/caixa/`, `backend/db/migrations/020_caixa.up.sql`, `backend/db/migrations/020_caixa.down.sql`, `backend/api/partes/caixa.json`, `backend/qa/cenarios/caixa.mjs`.

- C1 · GET /caixa?mes=YYYY-MM para admin. Totais em centavos no fuso local de recebimentos manuais e online por pago_em, estornos por estornado_em (mesmo se outra competência), despesas ativas e saldo líquido. Também saldos a receber e vencidos em aberto para vencimentos do mês. Cobrir mês vazio. Evitar duplicação de uma mensalidade com sucessivos pagamentos estornados. Não alterar a conciliação.
- C2 · Despesas com GET /despesas?mes=YYYY-MM paginado, POST /despesas (chave de idempotência, data civil, categoria, descrição, valorCentavos positivo e seguro) e DELETE /despesas/{despesaId} cancelamento lógico auditado e idempotente. Reter autor e histórico, excluir do total canceladas, impedir dupla inclusão concorrente e divergência de dados com mesma chave (409). Só admin da própria academia. 
- C3 · Testes Go e cenário integrado cobrindo permissões, data inválida, total em centavos, recebimento real de mensalidade, estorno, repetição e cancelamento de despesa e no mínimo duas academias.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 047` e `node .agents/fluxo.mjs conferir 047` na raiz.
