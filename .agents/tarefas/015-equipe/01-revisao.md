# APROVADA
Versão 7951fc44e4d000e2

## Conferência

- C1 e C2 · Li o código, os testes, a documentação e a migração nos dois sentidos. O aceite verifica a validade dentro da transação. O banco restringe o treinador ao escopo e guarda só o resumo. A emissão e o aceite agora bloqueiam primeiro a mesma linha da academia, evitando a promoção concorrente de bloqueio quando o emissor é também destinatário.
- C3 · Conferi as consultas de equipe e de reservas. Contagem e página partilham um instantâneo. A consulta do aluno restringe os dados pelo usuário, academia e papel ativo. Presença e cancelamento vêm das tabelas da operação.
- C4 · Em `backend/`, `gofmt -l internal/acesso/equipe.go internal/acesso/equipe_test.go` e `go vet ./internal/acesso` sem saída. `go test -count=1 ./internal/acesso` passou. No teste adicional `go test -overlay ... -run Codex ./internal/acesso`, reaproveitei um token autêntico com papel e usuário injetados no corpo. A API recusou ambos com 400 e rejeitou quebra de linha no token.
- Na raiz, `git diff` e `git diff --cached` vazios nos cinco caminhos novos. Versão e escopo conferidos novamente. A integração cobre PostgreSQL, disputa real pelo convite, consulta cruzada e migrações.
