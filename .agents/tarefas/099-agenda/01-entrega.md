# ENTREGA
Versão d56ac8937e6f279d

## Resultado
- C1 · Série semanal finita com fuso da academia, validação de treinador e equipe, transação, chave por usuário e conteúdo e cancelamento das próximas aulas com histórico preservado. Ver `backend/internal/agenda/central.go`, migração 042 e cenário `agenda-central.mjs`. O teste de semanas locais cobre mudança de horário de verão e horário inexistente.
- C2 · Fila por ordem de entrada com isolamento por academia, acesso próprio do aluno e acesso da equipe à aula. Reserva e capacidade serializadas por academia, com promoção do primeiro elegível após cancelamento ou aumento de capacidade. O cenário SQL/HTTP cobre repetição, permissões, limites, cancelamento e disputa.
- C3 · Formulário de Aulas permite repetição semanal, detalhe gerencia fila e cancelamento de série. A aba exporta `AgendaCentral` sem props e exibe aulas, ocupação e fila, com acesso ao detalhe. O teste do painel cobre consulta por papel, vínculo e ocupação.

## Verificações
- raiz · `gofmt -l backend/internal/agenda/central.go backend/internal/agenda/central_test.go backend/internal/agenda/espera.go backend/internal/agenda/http.go backend/internal/agenda/repositorio.go` · nenhuma saída.
- backend · `go test -count=1 ./internal/agenda` · passou.
- raiz · `node --check backend/qa/cenarios/agenda-central.mjs` · passou.
- raiz · `node --experimental-transform-types --test qa/painel/agenda-central.test.mjs` · 2 testes passaram, com avisos experimentais do Node.
- raiz · ESLint e Prettier nos sete arquivos TS/TSX alterados ou criados · passaram.
- raiz · `tsc --noEmit --incremental false --pretty false` · durante a implementação paralela apontou somente os módulos de loja estoque e comissoes ainda ausentes. Repetir após a entrega 100.

## Devolução e limites
- O cenário SQL/HTTP e a comparação visual em desktop e celular aguardam a integração coordenada com PostgreSQL e navegador. A execução conjunta e a geração dos clientes pertencem ao Codex.
- A fila usa bloqueio transacional por academia para manter reservas, capacidade e promoções consistentes. Candidatos temporariamente inelegíveis permanecem na fila e são reavaliados nas próximas liberações.
