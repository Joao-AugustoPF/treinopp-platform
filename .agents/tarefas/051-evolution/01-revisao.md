# APROVADA
Versão 633bd24260aa79c6

- C1 a C4 · Conferi os caminhos, índice e diffs da ficha. Revisei os dois transportes, contrato, migrações, testes, simulador e cenários. Conferência de número antes do envio e de instância ao receber, consulta após perda do pareamento, rejeição de QR externo, reuso da chave e não redirecionamento ao mudar provedor cobertos. O webhook exige o segredo próprio de cada instância.
- Em `backend` passaram gofmt -l, go vet, go test -count=1 de ./internal/whatsapp e go test -count=3 ./internal/whatsapp -run Evolution. JSON.parse da parte whatsapp e node --check em qa/evolution.mjs e qa/cenarios/{whatsapp,evolution}.mjs sem erros.
- A reversão com histórico exige migração específica para não perder dados. Ensaio HTTP conjunto a seguir, somente com provedores locais.
