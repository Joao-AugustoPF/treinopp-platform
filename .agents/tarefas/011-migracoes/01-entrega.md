# ENTREGA
Versão b092406c7a1607b3

## Resultado
- C1 · `status` distingue versões pendentes, aplicadas e divergentes pelo histórico e checksum. `arquivos_test.go` cobre ordem, lacunas, duplicatas e finais de linha. `postgres_test.go` verifica recusa de esquema preexistente e checksum alterado.
- C2 · `migracoes.go` serializa executores com bloqueio PostgreSQL e confirma DDL e registro na mesma transação. `transacao.go` recusa controles internos. O ensaio executou dois processos da CLI, reexecução e migração com erro, verificando a ausência da tabela e do registro da versão falha.
- C3 · A CLI aceita `status` e `up`, exige `DATABASE_URL` e produz erros sem a conexão. `main_test.go` cobre argumentos, configuração e falha de conexão. `db/migracoes.md` documenta banco novo, permissão de `btree_gist` e recuperação.
- C4 · `ensaio.mjs` cria PostgreSQL local descartável com senha aleatória, valida propriedade antes das escritas e remove somente o contêiner identificado. O ensaio usa cópia temporária para alterar checksum e provocar erro SQL.

## Verificações
- `backend/` · `gofmt -w cmd/migrate internal/migracoes` e `gofmt -l cmd/migrate internal/migracoes` · concluídos, saída da listagem vazia.
- `backend/` · `go vet ./cmd/migrate ./internal/migracoes` · passou.
- `backend/` · `go test -count=1 ./cmd/migrate ./internal/migracoes` · passou. O teste PostgreSQL é executado pelo roteiro abaixo.
- `backend/` · `go build ./cmd/migrate ./internal/migracoes` · passou.
- `backend/` · `node internal/migracoes/ensaio.mjs` · passou com PostgreSQL descartável, inclusive concorrência e rollback.
- raiz · `node .agents/fluxo.mjs conferir 011` · versão e nove arquivos do escopo conferidos.

## Devolução e limites
- A integração do lote permanece com o Codex. Os SQL reais não foram alterados.
