# APROVADA
Versão 09c646d653ee62e3

## Aceite individual
- R01 resolvido. Conferi o corte único do banco nas três atualizações. O cenário em PostgreSQL descartável manteve a aula passada com reserva e espera e cancelou a futura com ambas. Também validei choque de horários sem série parcial, repetição da chave, mudança de conteúdo, fuso e cancelamento repetido.
- R02 resolvido. O formulário em Agenda reutiliza Nova Aula para administrador, preserva a área Aulas e respeita a data de início da fila. Conferi permissões e o indicador com nome acessível. No Chromium de 390 e 1440 px criei três aulas, incluí um aluno na fila da primeira lotada, cancelei a reserva, confirmei a promoção e cancelei a série. O cenário cobre também capacidade maior, limite de reservas, disputa e outros espaços.
- Revi o diff, as novas rotas, os campos de contrato e as migrações nos dois sentidos. Nenhum arquivo preparado no índice. Repeti em backend gofmt -l internal/agenda e go test -count=1 ./internal/agenda. Na raiz node --check backend/qa/cenarios/agenda-central.mjs, node --experimental-transform-types --test qa/painel/agenda-central.test.mjs (4 testes), ESLint e Prettier nos oito TS/TSX, todos passaram. Executei separadamente o cenário agenda-central com withDatabase, withServer, checkAccess e validação do OpenAPI.
- As operações de escrita de agenda são serializadas por unidade. O teste funcional não mede o limite de carga desse bloqueio.
