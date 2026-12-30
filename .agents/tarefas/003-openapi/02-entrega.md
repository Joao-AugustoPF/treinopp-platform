# ENTREGA
Versão 4e81046300302e90

## Resultado
- R01 · A descrição do caminho documenta 405 e Allow. GET declara apenas 200. O verificador testa 405 e GET em Allow diretamente, com testes de status incorreto e cabeçalho ausente ou errado.
- R02 · Ajv 2020-12 substitui a validação artesanal. O schema vem do contrato. Testes cobrem anotações, status inválido, campo ausente e chave extra. Ajv 8.20.0 está fixado no pacote privado e lockfile local.

## Verificações
- backend/ · `npm --prefix api ci` · saída 0, instalação reproduzível, auditoria sem vulnerabilidades.
- backend/ · `node --test api/verificar.test.mjs` · saída 0, 9 testes aprovados, servidores temporários encerrados.
- backend/ · `npx --yes @redocly/cli@1.34.5 lint api/openapi.yaml` · saída 0, dois avisos sobre licença e ausência de 4xx na operação GET.
- raiz · `node .agents/fluxo.mjs conferir 003` · saída 0.

## Devolução e limites
- A licença permanece indefinida. A recusa de métodos é documentada no caminho, sem operação POST.
- A verificação contra a API Go permanece para a integração.
