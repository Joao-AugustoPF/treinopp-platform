# ENTREGA
Versão 6e08e5b329198209

## Resultado

- R01 · A conciliação grava o estado terminal validado em `mp_terminais` sob o bloqueio da mensalidade. Uma aprovação atrasada do mesmo vendedor, modo e pagamento não gera baixa. O cenário envia estorno antes da aprovação, confirma zero baixas e depois confirma a baixa de outro ID.
- R02 · Conexões, estados OAuth, credenciais cifradas e vínculo do vendedor são separados por modo. A reserva usa a mesma trava da conexão para impedir troca concorrente de vendedor. O cenário usa duas instâncias locais, testa a rejeição de estado de outro modo, a conexão de vendedores distintos, a troca recusada após checkout e a desconexão independente.
- C1 a C4 · Administrador mantém o acesso às conexões. Aluno titular, recepção e administrador mantêm o acesso ao checkout. O README exige bancos separados para homologação e produção, pois as baixas de ensaio exercitam o fluxo financeiro completo no banco conectado.

## Verificações

- `backend/` · `gofmt -l internal/mercadopago cmd/api/config.go` · sem saída.
- `backend/` · `go vet ./internal/mercadopago ./cmd/api` e `go vet -tags treinopp_qa ./internal/mercadopago ./cmd/api` · passaram.
- `backend/` · `go test -count=1 ./internal/mercadopago ./cmd/api` e `go test -tags treinopp_qa -count=1 ./internal/mercadopago ./cmd/api` · passaram. A cifra de outro modo foi rejeitada no teste Go.
- `backend/` · `node --check qa/mercadopago.mjs`, `node --check qa/cenarios/mercadopago.mjs`, `node --check qa/servidor.mjs`, `node --check qa/testar.mjs` · passaram.
- `backend/` · leitura de `api/partes/mercadopago.json` com `JSON.parse` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 019` · versão e caminhos conferidos.

## Devolução e limites

- R01 e R02 cobertos pelo cenário HTTP em `qa/cenarios/mercadopago.mjs`. O coordenador executará a integração PostgreSQL e HTTP em banco descartável, conforme o acordo. Nenhuma cobrança externa foi feita.
