# ENTREGA
Versão 5a6c27555604cc88

## Resultado
- C1 · Modelos com consulta, edição e arquivamento, equipamentos da academia, atribuição por cópia, edição com proteção das séries, conclusão e datas. `internal/treinos` preserva a ficha MoveKit e referências próprias. `qa/cenarios/treinos.mjs` cobre a atribuição, os registros, a edição e os bloqueios.
- C2 · `internal/agenda/disponibilidade.go` administra horários semanais no fuso da academia, lista horários livres e consulta a agenda unificada. `internal/treinos/avaliacoes.go` permite ao titular agendar, reagendar e cancelar. O limite de avaliações futuras é independente do limite de aulas e usa bloqueio do aluno.
- C3 · A autorização limita treinos ao titular, admin e treinador do aluno. A equipe autorizada consulta a agenda. O cenário cobre acessos indevidos, academias distintas, exercícios arquivados, concorrência de aula e avaliação e liberação do horário. Os papéis e campos estão documentados nos READMEs dos pacotes.

## Verificações
- backend/ · `gofmt -l internal/treinos internal/agenda` · saída 0, sem arquivos.
- backend/ · `go vet ./internal/treinos ./internal/agenda` · saída 0.
- backend/ · `go test -count=1 -v ./internal/treinos ./internal/agenda` · saída 0, incluindo validação de metadados e horários com mudança de fuso.
- backend/ · `node --check qa/cenarios/treinos.mjs` · saída 0.
- backend/ · leitura JSON de `api/partes/treinos.json` e `api/partes/agenda.json` · saída 0. Conferência em memória resolveu todas as referências dessas partes e encontrou 93 operações sem colisão nas partes presentes.
- raiz · `node .agents/fluxo.mjs conferir 021` · saída 0.

## Devolução e limites
- A execução dos cenários HTTP, a aplicação e reversão da migração 015 e os ensaios concorrentes com PostgreSQL ficam para a integração do coordenador conforme o acordo do lote. Não executei Docker nem gerei arquivos compartilhados.
- O reagendamento conserva o treinador; o titular escolhe uma faixa livre. Os horários são devolvidos em UTC com o fuso da academia na consulta.
