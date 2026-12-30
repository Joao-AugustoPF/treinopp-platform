# APROVADA
Versão da39a0d3de08a3d0

- I02 · Revisei a montagem do PUT sem o campo opcional, as contagens antes e depois do reprocessamento e a entrega. O teste agora distingue o bloqueio da emissão quando faltam dados e a retomada posterior. Conferi a versão, o diff e o índice na raiz.
- Em backend repetidos com êxito gofmt -l, go vet, go test -count=1 e -count=3 de ./internal/fiscal, JSON.parse da parte fiscal e node --check qa/cenarios/fiscal.mjs. Nova execução conjunta obrigatória.
