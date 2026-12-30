# ENTREGA
Versão 351747be727363c8

## Resultado
- C1 · Rotas de treinadores exigem admin para criação e vínculo ativo para leitura. Associação bloqueia o vínculo na transação e acrescenta papel treinador. Alunos recebem somente id e nome.
- C2 · Rotas de exercícios exigem treinador ou admin para criação. Listagens usam filtro literal, ordenação estável, paginação compartilhada e total filtrado.
- C3 · Migração 004 reversível com referências compostas e índices únicos normalizados. Testes de unidade cobrem validações e tradução segura de erros.

## Verificações
- backend/ · `gofmt -w internal/catalogo` e `gofmt -l internal/catalogo` · saída 0, sem arquivos pendentes.
- backend/ · `go test -count=1 ./internal/catalogo` · saída 0, aprovado.
- backend/ · `go vet ./internal/catalogo` · saída 0.
- raiz · `node .agents/fluxo.mjs conferir 006` · saída 0.

## Devolução e limites
- A integração HTTP com PostgreSQL e a reversão das migrações ficam para o ensaio do coordenador.
