# APROVADA
Versão c3dc7f0c29b52ca4

- R01 resolvido. Em um repositório de teste com tipos divergentes, o verificador saiu com erro e orientou sincronizar o app sem alterar o destino. A geração seguinte restaurou a igualdade dos arquivos. Conferi o código da CLI, a função de comparação, os testes e o consumidor do Expo.
- C1 a C3 conferidos na raiz com node backend/api/gerar.mjs --check, npm --prefix backend/clientes test (3 testes e compilação), node backend/clientes/verificar.mjs backend/api/openapi.yaml ../treinup-app/types/treinopp-api.d.ts e node backend/clientes/sincronizar.mjs ../treinup-app --check. Mesmo SHA256 nas duas declarações. No app npm test passou em 11 casos e npm run typecheck passou.
