# APROVADA
Versão f6d886fe745eacf8

## Conferência
- C1 · Conferi migração, rota, autorização e UPDATE limitado a academia e linha ativa, com 404 após arquivar. O SQL de subida só acrescenta colunas opcionais. Conferi com Node os 28 tipos e as seis imagens das restrições em relação ao OpenAPI. O vínculo por id permanece intacto.
- C2 · Li as consultas parametrizadas, a contagem por tipo após restringir a academia e o filtro de movimentações antes de paginar. Conferi que as listas sem destaques mantêm a ordenação e que a ordem SQL só usa duas constantes. A busca literal por % e os filtros repetidos são contraexemplos cobertos.
- C3 · Na raiz conferi os dois diffs Git e os dez arquivos da versão, incluindo os cenários e o par de migrações. Em backend/ executei `gofmt -l cmd internal` sem pendências e `go test -count=1 ./internal/catalogo ./internal/treinos ./internal/migracoes` com três pacotes aprovados. `node --test api/verificar.test.mjs api/contrato.test.mjs` passou 12/12. `node --check` passou em qa/cenarios/treinos.mjs e qa/cenarios/exercicios.mjs. O ensaio PostgreSQL pertence à integração, incluindo os cenários de 403, 409 e 404.
