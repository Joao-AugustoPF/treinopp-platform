# APROVADA
Versão 62dca2fe20abccfb

## Conferência

- C1 e C4 · Revisei a configuração exclusiva, o interpretador de chaves go-jose, o cache, os testes, os módulos e a validação JWT. Somente a URL fixa configurada fornece chaves. A verificação recusa ID token e cliente não autorizado. No teste adicional `go test -overlay ... -run Codex ./internal/acesso`, 25 consultas simultâneas de identificadores desconhecidos fizeram só uma atualização após a carga inicial. A chave anterior continuou válida e um documento com identificadores repetidos foi rejeitado.
- C2 e C3 · O contexto leva o nome e o e-mail verificados. Os vínculos e cadastros são associados por usuário e academia. O banco determina os papéis. A revogação revalida o gestor dentro da transação após obter o bloqueio da academia. Li os testes de vínculo duplo e autorrevogação.
- Em `backend/`, `gofmt -l cmd/api internal/acesso`, `go mod verify`, `go mod tidy -diff`, `go vet ./cmd/api ./internal/acesso` e `go test -count=1 ./cmd/api ./internal/acesso` passaram. Na raiz conferi os dois diffs Git e os arquivos novos indicados em `conferir 014`. Credenciais locais ignoradas e fora do escopo. O teste de token real e a disputa de dois gestores ficam no ensaio conjunto.
