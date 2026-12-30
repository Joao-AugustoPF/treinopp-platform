# ENTREGA
Versão 2870c17f149265bd

## Resultado
- C1 · `/healthz` continua indicando processo vivo. `/readyz` usa `PingContext` com limite de 1 s e respeita cancelamento. Sem banco ou com falha retorna 503 com `status=indisponivel`. A inicialização permite que o processo permaneça vivo enquanto o banco está indisponível. As rotas públicas retornam `no-store` e recusam métodos diferentes de GET com `Allow: GET`. `TestReadiness`, `TestReadinessCancellationAndMethods`, `TestReadinessRespectsDeadline` e `TestConfigureDoesNotRequireDatabaseAtStartup` cobrem os casos.
- C2 · O servidor limita cabeçalhos a 64 KiB e conserva os timeouts anteriores. O diagnóstico preserva escrita, streaming e `ResponseController`. Eventos JSON `requisicao_5xx` e `requisicao_lenta` incluem `codigo`, `duracao_ms` e `grupo` de valores fixos. O limite de lentidão é 2 s. Mensagens de erro do servidor e de resposta são registradas sem conteúdo privado.
- C3 · `TestDiagnostics`, `TestOperationGroupsAreFixed`, `TestDiagnosticsStreaming`, `TestDiagnosticsRethrowsPanicWithoutPrivateData`, `TestResponseErrorDoesNotLogPrivateData` e `TestServerLogRedactsHTTPMessages` cobrem erros, lentidão, fluxo e ausência de marcadores privados. Os testes de duração usam relógio injetado.

## Verificações
- `backend/` · Go 1.27.5 · `gofmt -w` nos arquivos Go alterados, seguido de `gofmt -l` nos mesmos arquivos · sem saída na conferência.
- `backend/` · `go vet ./cmd/api ./internal/httpapi ./internal/web` · passou.
- `backend/` · `go test -count=1 ./cmd/api ./internal/httpapi ./internal/web` · passou. O teste preexistente de desligamento usa listener temporário em loopback e o encerra. Não houve conexão com banco.
- Raiz · `git diff` e `git diff --cached` nos caminhos da ficha · sem saída, pois os arquivos estão não rastreados. Conferi o estado e li os arquivos alterados. `node .agents/fluxo.mjs conferir 040` · versão acima.

## Devolução e limites
- Para verificar o alarme local, consulte `/readyz` em uma API já iniciada sem banco e observe `requisicao_5xx`, `codigo=503` e `grupo=prontidao` no stderr JSON. Uma requisição de pelo menos 2 s emite `requisicao_lenta` quando termina, salvo se já gerar `requisicao_5xx`. O teste de relógio valida esse limite sem espera real.
- A integração com PostgreSQL temporário e a simulação real de indisponibilidade ficam para o Codex. Não iniciei API com banco, Docker ou serviços persistentes.
