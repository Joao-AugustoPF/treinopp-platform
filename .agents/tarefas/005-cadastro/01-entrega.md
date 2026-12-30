# ENTREGA
Versão fdf2136ecd8ac938

## Resultado

- C1 · `internal/cadastro` cria academia, vínculo e papel admin na mesma transação. Valida nome e fuso, usa `America/Sao_Paulo` por padrão e consulta a academia com vínculo ativo.
- C2 · Cadastro sem identidade local aceita dados validados, com data civil comparada no fuso da academia. O índice de e-mail por academia impede duplicatas, traduzidas em 409. A listagem usa filtro literal por nome ou e-mail, ordenação estável e contagem na mesma transação de leitura, inclusive em página vazia.
- C3 · Convites aleatórios expiram em uma hora e têm apenas o resumo SHA-256 persistido. A emissão revoga convites anteriores. A aceitação bloqueia o aluno, consome o convite e associa a identidade autenticada ao vínculo ativo e ao papel aluno em transação. Vínculo revogado ou cadastro já associado impede a operação.
- C4 · `003_cadastro.up.sql` e `003_cadastro.down.sql` criam e revertem as tabelas com referências compostas. Testes cobrem validação, paginação, filtros inválidos, tokens e acesso sem identidade.

## Verificações

- `backend/` · `gofmt -w ./internal/cadastro` e `gofmt -l ./internal/cadastro` · formatado, saída vazia.
- `backend/` · `go test -count=1 ./internal/cadastro` e `go vet ./internal/cadastro` · passaram com Go 1.27.5.
- `backend/` · projeto PostgreSQL descartável `treinopp-005-sql-8953ee879ca34c5281f335a4ed3cdf65`, via `docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste` · migrações 001, 002 e 003 aplicadas, duplicata com diferenças de caixa não inserida, 003 revertida. Projeto e volume removidos. O teste unitário verifica a tradução de conflito para 409.
- Raiz · `node .agents/fluxo.mjs conferir 005` · versão `fdf2136ecd8ac938`, somente caminhos atribuídos.

## Devolução e limites

- A suíte HTTP com PostgreSQL, incluindo isolamento, revogação, paginação de 23 alunos e uso único concorrente do convite, permanece para a integração do coordenador.
