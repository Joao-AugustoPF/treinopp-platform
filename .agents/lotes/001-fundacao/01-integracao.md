# INTEGRADA
Versão 001/01/5643d85055eb34d9 002/01/91b3711a67bd5ca8 003/02/4e81046300302e90

- O painel permaneceu idêntico à base. TypeScript passou em `yarn tsc --noEmit` com Node 22.14.0. As três revisões individuais foram confirmadas antes da integração.
- Go 1.27.5 em `backend/` passou em `gofmt -l .`, `go vet ./...`, `go test -count=1 ./...` e `go build ./...`. Processo real em 127.0.0.1 na porta 8080 sem banco nem Appwrite. Portas inválidas rejeitadas.
- Instalação limpa dos pacotes do contrato, Redocly 1.34.5 sem erros e nove testes de `api/verificar.test.mjs` aprovados, inclusive o de resposta incompatível. Avisos de licença e 4xx do GET de saúde documentados na revisão 003.
- `node api/verificar.mjs` passou antes e depois de executar `./db/testar.ps1`. GET retornou 200 com JSON esperado, POST e PUT devolveram 405 com Allow e as rotas desconhecidas responderam 404.
- PostgreSQL real em projeto exclusivo `treinopp-002-3ff35683ac93488085d05b1949fa2cd9`. Criação do zero, testes de vínculo, reversão, confirmação de ausência das tabelas, reaplicação e nova execução dos testes. Sem rede externa. O contêiner e o volume de teste foram removidos.
- Interrupção e liberação da porta em 0,016 s. A versão de `node .agents/fluxo.mjs integrar` ficou idêntica nos dois extremos do ensaio. A ligação da API ao banco pertence ao próximo lote.
