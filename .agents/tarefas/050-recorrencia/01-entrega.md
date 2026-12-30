# ENTREGA
Versão 1855a4e3a26ea61d

## Resultado
- C1 · Rotas de consulta, início e cancelamento em `rotas_recorrencia.go` e `recorrencia.go`. A reserva bloqueia a assinatura, protege o vendedor, evita despacho duplicado e limita as competências. O checkout avulso e a desconexão respeitam a recorrência aberta. Testes de período, validação, assinatura e criação sem cartão em `recorrencia_test.go`. O cenário HTTP cobre permissões, concorrência, falha anterior ao despacho e respostas incertas.
- C2 · `parcelas.go` e `webhook.go` verificam assinatura e recursos remotos, conciliam a competência e preservam baixas e estornos. Pendências permitem nova consulta administrativa. `ReconciliarRecorrencia` oferece busca paginada para uso periódico. A consulta continua após parcela conflitante. O cenário HTTP inclui reentrega, estorno, contestação, divergência e descoberta de notificação perdida.
- C3 · Migração 023, contrato em `api/partes/mercadopago.json`, provedor de ensaio e `qa/cenarios/recorrencia.mjs` adicionados ou adaptados. O README registra o contrato e os limites de recuperação.

## Verificações
- `backend/` · `gofmt -w` nos arquivos Go próprios · concluído.
- `backend/` · `go vet ./internal/mercadopago` · passou.
- `backend/` · `go test -count=1 ./internal/mercadopago` · passou.
- `backend/` · `node --check qa/mercadopago.mjs` e `node --check qa/cenarios/recorrencia.mjs` · passaram.
- `backend/` · `node -e "JSON.parse(require('fs').readFileSync('api/partes/mercadopago.json','utf8'))"` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 050` e `pedido 050` · escopo conferido. `git diff --check` e `git diff --cached --check` no escopo · sem apontamentos. Os arquivos novos foram lidos durante a implementação.

## Devolução e limites
- Ensaio HTTP com PostgreSQL, migração e provedor de QA permanece para a integração do Codex. Não foram iniciados servidores ou Docker nesta rodada.
- O despacho incerto sem recurso remoto encontrável permanece pendente para análise operacional. A busca de parcelas usa o contrato de provedor simulado, sem validação contra o serviço externo.
- A próxima base deve bloquear o cancelamento financeiro da assinatura enquanto houver recorrência aberta e impedir baixa manual em competências cobertas, usando a trava da assinatura. O método periódico ainda precisa de agendamento em lote posterior.
