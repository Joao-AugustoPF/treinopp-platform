# ENTREGA
Versão d65e2f854fe285cf

## Resultado
- C1 · `cmd/api/config.go` valida configuração conjunta, chave pública e conexão PostgreSQL, limita pool e tempo de requisição. Sem configuração mantém saúde pública. `TestConfigure` cobre ausência, configuração parcial e chave ausente. README documenta ambiente e migrações.
- C2 · `internal/acesso/token.go` valida RS256, tipo, emissor, audiência, expiração e subject, rejeita Authorization duplicado e NUL. Identidade local por issuer e subject únicos na migração 002. `TestTokenValidation` e `TestMissingTokenAndAccess` cobrem tokens válidos e inválidos.
- C3 · `internal/acesso/routes.go` lista vínculos ativos e permite revogação por admin sem autorrevogação. `Require` consulta vínculo e papéis no banco. `TestRequire` cobre vínculo ausente e papéis permitidos e negados com driver de teste.
- C4 · `cmd/api/config.go` registra módulos de cadastro e catálogo atrás da autenticação. `internal/web/web_test.go` cobre JSON desconhecido, excessivo, vazio e com segundo objeto, paginação e e-mail. Saúde preservada.

## Verificações
- `backend/` · `go version` · go1.27.5 windows/amd64 portátil.
- `backend/` · `go mod tidy` · código 0.
- `backend/` · `gofmt -l cmd/api`, `gofmt -l internal/httpapi`, `gofmt -l internal/acesso`, `gofmt -l internal/web` · sem saída.
- `backend/` · `go vet ./cmd/api ./internal/httpapi ./internal/acesso ./internal/web` · código 0.
- `backend/` · `go test -count=1 ./cmd/api ./internal/httpapi ./internal/acesso ./internal/web` · todos passaram.
- `backend/` · `go build ./...` · código 0.
- Raiz · `node .agents/fluxo.mjs conferir 004` · versão d65e2f854fe285cf.

## Limites
- Ensaios PostgreSQL reais, revogação e integração HTTP são responsabilidade do coordenador na integração do lote.
