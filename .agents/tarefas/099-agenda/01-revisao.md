# CORRIGIR
Versão d56ac8937e6f279d

## Impedimentos
- R01 · P1 · C1 · cancelarSerie, backend/internal/agenda/central.go
  - As três instruções UPDATE consultam clock_timestamp separadamente para selecionar ocorrências. Se uma aula começar entre elas, as reservas podem ficar canceladas sem o cancelamento da aula ou da fila. Obter um instante único do banco depois do bloqueio e reutilizá-lo nos três cortes. Cobrir série mista, com uma ocorrência passada e outra futura, e verificar reservas e espera das duas.
- R02 · P2 · C3 · AgendaCentral e AulaDetalhe
  - A agenda vazia da central só informa falta de aulas. Incluir o botão Nova Aula com o AulaForm existente para OWNER e revalidar no fechamento. Permitir entrar na fila apenas antes do início, de acordo com a API. A barra de ocupação precisa de nome acessível e a consulta da fila com erro não deve indicar carregamento. Validar papéis e data nos testes pertinentes.

## Conferência
- Conferi a versão e o diff. Em backend, gofmt -l internal/agenda sem saída, go test -count=1 ./internal/agenda passou. Na raiz, node --check backend/qa/cenarios/agenda-central.mjs, node --experimental-transform-types --test qa/painel/agenda-central.test.mjs, ESLint e Prettier nos sete arquivos passaram. Executei o cenário individual em PostgreSQL descartável com contrato, incluindo colisão na segunda semana e disputa de fila. Os dois casos acima permanecem descobertos.
