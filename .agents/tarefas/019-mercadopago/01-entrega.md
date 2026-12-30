# ENTREGA
Versão e7d3b2a51b9f13e1

## Resultado

- C1 · Administrador consulta disponibilidade, conecta com PKCE e estado vinculado à academia e ao solicitante, e desconecta removendo os tokens locais. AES-GCM associa os dados à academia e à finalidade; a renovação serializa o acesso à conexão. `mercadopago_test.go` cobre configuração e cifra; `qa/cenarios/mercadopago.mjs` cobre os papéis, o estado e a renovação.
- C2 · Aluno titular, recepção e administrador obtêm a preferência de uma mensalidade em aberto. Valor vem do banco, vendedor recebe diretamente, sem comissão. Reuso e recuperação da preferência evitam repetir uma criação incerta. O pacote valida o domínio, a referência, o vendedor e o valor da preferência. O teste Go cobre valor e URL; a QA cobre isolamento, concorrência e baixa anterior.
- C3 · Webhook público valida HMAC e consulta o pagamento com o token do vendedor. Confere referência, vendedor, modo, moeda, valor e forma; bloqueia a mensalidade antes de baixar ou estornar. Histórico registra repetições e conflitos. Testes Go cobrem assinatura e valores; a QA cobre assinatura inválida, divergências, aprovação, reenvio, contestação e estorno.
- C4 · Migração reversível, contrato e provedor local de QA com segredos efêmeros. A tag `treinopp_qa` aceita somente porta de loopback; o binário normal rejeita essa configuração. README descreve configuração e limites.

## Verificações

- `backend/` · `gofmt -l internal/mercadopago cmd/api/config.go` · sem saída.
- `backend/` · `go vet ./internal/mercadopago` e `go vet -tags treinopp_qa ./internal/mercadopago` · passaram.
- `backend/` · `go test -count=1 ./internal/mercadopago` e `go test -tags treinopp_qa -count=1 ./internal/mercadopago` · passaram.
- `backend/` · `go vet ./cmd/api` e `go test -count=1 ./cmd/api` · passaram após estabilização das dependências de treinos.
- `backend/` · `node --check qa/mercadopago.mjs`, `node --check qa/cenarios/mercadopago.mjs`, `node --check qa/servidor.mjs`, `node --check qa/testar.mjs` · passaram.
- `backend/` · leitura de `api/partes/mercadopago.json` com `JSON.parse` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 019` · versão acima e caminhos do escopo conferidos.

## Devolução e limites

- A integração HTTP com PostgreSQL e o provedor local de QA será executada pelo coordenador na integração do lote, conforme o acordo. Nenhuma cobrança ou chamada externa foi feita.
- A reconexão da mesma conta é necessária para conciliar pagamentos pendentes após desconexão. Divergências, estornos parciais e contestações sem estorno confirmado ficam registrados para análise.
