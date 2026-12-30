# APROVADA
Versão 2863b460892b870e

## Conferência

- C1 e C2 · Inspecionei os handlers, a validação de filtros, os valores em centavos e a cópia dos dados do plano. Conferi o intervalo de vigência, a data civil no fuso da academia e a interrupção a partir da competência seguinte. As restrições de exclusão e de unicidade cobrem respectivamente períodos e mensalidades. A geração em lote reaproveita a individual e permite repetição após interrupção.
- C3 · O estorno manual tem condição de origem na atualização. O registro de baixa salva autor e motivo e a consulta do aluno omite o autor e o motivo interno da baixa. A migração preserva referências externas por vendedor para a futura conciliação.
- C4 · Li os arquivos novos, documentação, migração, cenário e contrato, e conferi os diffs. Em `backend/`, `gofmt -l ./internal/financeiro`, `go vet ./internal/financeiro`, `go test -count=1 ./internal/financeiro`, leitura do JSON e `node --check qa/cenarios/assinaturas.mjs` passaram. Com `go test -overlay ... -run Codex` verifiquei a recusa de cartão como baixa manual, datas de fim de mês em anos seculares e erro de exclusão encapsulado retornando 409. A avaliação da concorrência real fica na integração.
