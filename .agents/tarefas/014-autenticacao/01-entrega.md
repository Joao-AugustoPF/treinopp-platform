# ENTREGA
Versão 62dca2fe20abccfb

## Resultado

- C1 · `cmd/api/config.go`, `token.go` e `jwks.go` preservam saúde e PEM, aceitam JWKS em modo exclusivo e verificam RS256, emissor, audiência, expiração, subject e as claims do acesso Keycloak. `jwks_test.go`, `token_test.go` e `config_test.go` cobrem os caminhos válidos e inválidos.
- C2 · `routes.go` reúne os vínculos ativos, papéis do banco e IDs opcionais por academia. `token_test.go` verifica o retorno com identidade validada e vínculos distintos.
- C3 · `routes.go` registra a equipe e impede autorrevogação. A transação bloqueia a academia, revalida o administrador e preserva um administrador ativo. `token_test.go` verifica autorrevogação e erro sem token.
- C4 · `jwks_test.go` usa servidor local e chaves temporárias, incluindo rotação, assinatura inválida, ID token, URL no token e redirecionamento. `README.md` documenta os modos e limites.

## Verificações

- `backend/` · `gofmt -l cmd/api/config.go cmd/api/config_test.go cmd/api/main.go cmd/api/main_test.go internal/acesso/token.go internal/acesso/token_test.go internal/acesso/routes.go internal/acesso/jwks.go internal/acesso/jwks_test.go` · sem saída.
- `backend/` · `go mod verify` · todos os módulos verificados.
- `backend/` · `go mod tidy -diff` · sem diferenças.
- `backend/` · `go vet ./cmd/api ./internal/acesso` · passou.
- `backend/` · `go test -count=1 ./cmd/api ./internal/acesso` · ambos passaram.
- Raiz · `node .agents/fluxo.mjs conferir 014` · versão acima.

## Devolução e limites

- A biblioteca go-jose interpreta as chaves públicas; o cache limita consultas e rejeita redirecionamentos. Nenhuma URL é obtida do token.
- O coordenador verifica o token real do Keycloak e a concorrência de revogações em PostgreSQL durante a integração. Não houve acesso a provedores reais nesta tarefa.
