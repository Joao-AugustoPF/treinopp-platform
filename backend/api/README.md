# Contrato HTTP

[openapi.yaml](openapi.yaml) contém OpenAPI 3.1 em sintaxe JSON, também válida em YAML 1.2. O contrato documenta a saúde do processo e as operações autenticadas do painel e do aplicativo. A versão da API usa o prefixo `/v1`.

- Envie `Authorization: Bearer <token>` nas rotas privadas. `GET /v1/me` retorna a conta local e os vínculos ativos. O `id` em `/v1/academias/{id}` identifica a academia selecionada.
- Listas paginadas retornam `{items,total}`. A primeira página é `page=0`, o padrão é `pageSize=10` e o máximo é 100. Consulte os parâmetros de filtro de cada operação.
- Valores usam centavos e pesos usam gramas. Datas civis seguem `YYYY-MM-DD` e competências seguem `YYYY-MM`. Horários exigem fuso RFC3339. A agenda e as avaliações comparam instantes na precisão de microssegundos.
- Erros de negócio usam `{code,message}`. Erros do roteador podem ter outro corpo. Códigos 403, 404 e 409 representam falta de permissão, ausência no contexto e conflito, respectivamente. Na reserva, preserve a mesma `Idempotency-Key` ao reenviar a mesma solicitação.

## Atualizar uma operação

Edite apenas a parte correspondente em [partes](partes). Os nomes comuns e os parâmetros de caminho utilizados por vários módulos ficam em `comum.json`. Em `backend/`, execute `node api/gerar.mjs` e `npm --prefix clientes run gerar`. O gerador recusa definições duplicadas. A CI compara o contrato e os tipos gerados com os arquivos versionados. Cada operação nova exige um cenário de sucesso em [qa](../qa).

## Reproduzir

Em `backend/`, com Node.js 22, npm, Go e Docker local disponíveis, execute

```sh
npm --prefix api ci --ignore-scripts
npx --yes @redocly/cli@1.34.5 lint api/openapi.yaml
node --test api/verificar.test.mjs api/contrato.test.mjs
node qa/testar.mjs
```

O verificador [de saúde](verificar.mjs) aceita apenas HTTP no loopback. Para conferir um processo já iniciado, use `node api/verificar.mjs http://127.0.0.1:8080`. O Redocly pode avisar sobre a licença não definida e a ausência de uma resposta 4xx para `GET /healthz`. O 405 se aplica a outro método.

O [verificador de domínio](contrato.mjs) usa Ajv 2020 e ajv-formats para conferir os códigos, os corpos das respostas e os corpos de sucesso declarados nas chamadas do [ensaio com PostgreSQL](../qa/testar.mjs). Se uma operação privada ficar sem um caso de sucesso, o ensaio falha. Cabe aos testes de negócio conferir permissões, parâmetros, filtros e efeitos no banco. Ao mudar uma rota, atualize o contrato e os casos correspondentes na mesma entrega.
