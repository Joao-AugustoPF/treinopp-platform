# INTEGRADA
Versão 051/02/7760a4dec1149538 052/01/2f944671baf0d7c7 053/03/da39a0d3de08a3d0

- Integração na versão conferida após I01 e I02. Em backend passaram npm --prefix api ci --ignore-scripts, gofmt -l cmd internal vazio, go mod verify, go mod tidy -diff, go vet ./..., go test -count=1 ./..., go build ./..., node --test api/verificar.test.mjs api/contrato.test.mjs (12 testes) e node qa/testar.mjs.
- 25 migrações aplicadas, revertidas e reaplicadas, 60 tabelas, 125 operações privadas verificadas com OpenAPI e 708 exercícios reais. I01 distingue telefone ocupado de instância revogada. I02 exercita ausência de CPF sem violar o contrato do PUT. A API e o serviço de mensagens rodaram isolados com os adaptadores de ensaio.
- Testados os dois provedores de mensagens, IA com gravação após edição, fila fiscal com perda de resposta, elegibilidade, reativação, rejeição, concorrência e estorno. PostgreSQL descartável removido. Pendentes verificações externas de homologação, agendamento e telas em lotes posteriores.
