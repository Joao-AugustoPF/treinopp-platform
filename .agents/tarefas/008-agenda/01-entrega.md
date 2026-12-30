# ENTREGA
Versão 76c641c3304bc819

## Resultado

- C1 · `internal/agenda/http.go` e `repositorio.go` criam aulas para treinador da academia e listam por intervalo com vagas disponíveis. `validacao.go` exige fuso RFC3339, intervalo crescente e capacidade positiva.
- C2 · Reservas bloqueiam a aula antes de verificar horário e vagas. O índice parcial impede duplicatas ativas. A chave de idempotência vincula solicitante, academia, aula e aluno, devolve o mesmo id e rejeita parâmetros diferentes. Aluno com papel de treinador atua como titular, salvo se também for admin ou recepção.
- C3 · Cancelamento e presença bloqueiam aula e reserva, verificam titular ou equipe autorizada e preservam idempotência. `006_agenda.up.sql` cria presença única com ator e instante, além de referências compostas por academia. A reversão está em `006_agenda.down.sql`.
- C4 · `agenda_test.go` cobre validação temporal, capacidade, chave, repetição, conflito e rotas sem identidade. `README.md` registra contratos e limites.

## Verificações

- `backend/` · `gofmt -w ./internal/agenda` e `gofmt -l ./internal/agenda` · formato aplicado, saída vazia.
- `backend/` · `go test -count=1 ./internal/agenda` · passou com Go 1.27.5.
- `backend/` · `go vet ./internal/agenda` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 008` · versão `76c641c3304bc819`, somente caminhos atribuídos.

## Devolução e limites

- A validação de migrações e dos fluxos HTTP concorrentes com PostgreSQL real cabe à integração do coordenador. Nenhuma instância de banco foi iniciada nesta tarefa.
