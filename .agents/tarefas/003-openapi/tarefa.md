# 003 · Contrato OpenAPI e verificação HTTP

**Resultado** · O contrato de saúde pode ser validado e comparado com a resposta HTTP efetiva. O Luna 3 consegue trabalhar com um servidor de teste, independentemente do Luna 1. Leia o [acordo do lote](../../lotes/001-fundacao/integracao.md).

**Escrita exclusiva** · `backend/api/`, incluindo `openapi.yaml`, `README.md`, verificações e testes. Sem editar o servidor, banco, pacotes do painel, módulos Go ou lockfiles de outros agentes. Não criar um segundo servidor de produção.

## Critérios de aceite

- C1 · Descrever `GET /healthz` em OpenAPI 3.1 com identificador de operação, resposta 200, mídia `application/json` e objeto que exige apenas `status` igual a `ok`. Sem autenticação. Documentar a regra para 405 e `Allow`, sem declarar POST como uma operação suportada.
- C2 · Documentar em poucas linhas o padrão proposto para erros futuros de `/v1` com código estável, mensagem e campos inválidos opcionais, preservando o status HTTP. Não inventar endpoints de negócio, login ou SDKs.
- C3 · Validar a especificação com ferramenta apropriada e versão reproduzível. Implementar uma verificação executável, com tempo limite, que lê o contrato e verifica GET, método não permitido e caminho desconhecido contra uma URL de loopback configurável. O teste deve falhar com corpo ou status incompatível. Não manter outra cópia independente do schema no teste.
- C4 · A suíte isolada usa servidor local temporário em porta livre e inclui um caso correto e pelo menos um incompatível. Documentar no README da pasta os comandos para rodar a suíte e testar a API real a partir de `backend/`. Evitar dependências desnecessárias. Se precisar de uma ferramenta, fixe a versão apenas dentro do seu escopo.

## Verificação obrigatória

Registrar comandos reais de validação do OpenAPI, suíte positiva e negativa, códigos de saída e limpeza do processo de teste. O Codex executará a verificação contra o servidor real na integração. Na raiz, `node .agents/fluxo.mjs conferir 003`.

**Reversão** · O teste não altera dados nem requer serviços permanentes. Desligar o servidor temporário e deixar a porta livre.
