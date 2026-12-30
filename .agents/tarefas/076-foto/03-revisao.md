# APROVADA
Versão cda4a24cb7d929d2

## Conferência
C1 a C3 aprovados. Revisei migrações, regras de acesso, contrato e os arquivos alterados, inclusive os novos. Na pasta backend/ gofmt -l internal/cadastro internal/arquivos ficou vazio. Passaram go test -count=1 ./internal/cadastro ./internal/arquivos, go test -count=1 ./internal/migracoes, node --test api/verificar.test.mjs api/contrato.test.mjs, node api/gerar.mjs --check, node --check qa/cenarios/arquivos.mjs e npm --prefix clientes test.

R01/R02/R03 resolvidos. Com withDatabase, withServer, checkAccess e qa/cenarios/arquivos.mjs, as 33 migrações aplicaram, reverteram e reaplicaram em PostgreSQL temporário. Confirmei as associações nas duas ordens, papel retirado do autor, academias distintas, limpeza, confirmação da foto na lista autorizada, substituição e remoção. Repeti o caso divergente de vincular a imagem da ficha ao perfil público. A API recusou tanto o PATCH quanto o link para o aluno, ambos com 404. A mídia social comum segue funcional.
