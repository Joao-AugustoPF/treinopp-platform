# APROVADA
Versão 4e81046300302e90

## Conferência independente
- R01 resolvido. A descrição do caminho documenta a recusa de outros métodos. A operação GET especifica só a resposta real e o teste reprova status incorreto, ausência de Allow ou ausência de GET nesse cabeçalho.
- R02 resolvido. Ajv 8.20.0 valida a especificação 2020-12 com anotações, propriedade obrigatória e recusa de propriedades extras. Versão fixada no pacote privado e lockfile local.
- C1 a C4 · Em `backend/`, instalação limpa com `npm --prefix api ci --ignore-scripts`, nove testes de `node --test api/verificar.test.mjs` e `npx --yes @redocly/cli@1.34.5 lint api/openapi.yaml` passaram. Revisados o padrão de erros e o limite de loopback. Restaram avisos de licença não escolhida e ausência de resposta 4xx para o GET de saúde. Não inventar um erro de negócio para o endpoint de saúde.
