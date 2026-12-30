# 001 · Servidor HTTP e saúde da API

**Resultado** · O desenvolvedor inicia o processo Go e verifica que ele está vivo sem depender de banco, Appwrite ou credenciais. Acordo em [001 · Fundação](../../lotes/001-fundacao/integracao.md).

**Escrita exclusiva** · `backend/go.mod`, `backend/cmd/api/`, `backend/internal/httpapi/` e `backend/README.md`. Use somente a biblioteca padrão. Ponto de entrada em `cmd/api`, handler testável, testes e instruções curtas no README da API. Crie só as pastas necessárias. A ficha 002 cuida do banco, a 003 do contrato. Nenhuma delas depende da sua implementação para começar.

## Critérios de aceite

- C1 · Em `backend/`, `go run ./cmd/api` inicia em `127.0.0.1:8080` por padrão, separado do painel em 8082. Documentar como iniciar, testar e alterar a porta por `PORT`. Porta inválida deve encerrar com mensagem clara e código de falha.
- C2 · `GET /healthz` devolve 200, tipo `application/json` e objeto `{"status":"ok"}`, sem dados do host. A resposta indica vida do processo, mesmo sem banco ou identidade configurados.
- C3 · `POST /healthz` devolve 405 e `Allow` com GET entre os métodos permitidos. `GET /inexistente` devolve 404. Cobrir as três chamadas com `net/http/httptest`, conferir JSON decodificado e validar a configuração de porta em teste separado.
- C4 · O servidor limita o tempo de leitura dos cabeçalhos. Ao receber interrupção, deixa de aceitar conexões e encerra em até cinco segundos.

## Verificação obrigatória

Em `backend/` registrar `go version`, `gofmt -l cmd/api` sem saída e o mesmo para `internal/httpapi` se existir. Rodar `go vet ./...`, `go test -count=1 ./...` e `go build ./...`. Exercitar o processo em loopback, interromper só o processo criado e verificar a liberação da porta. Se 8080 estiver ocupada, usar outra porta no ensaio e testar o padrão em teste automatizado. Liberar a porta antes de devolver ao Codex.

Na raiz, `node .agents/fluxo.mjs conferir 001`. Se faltar Go, comunicar o impedimento ao coordenador. Não alterar instalações globais.

**Reversão** · Parar o processo local. Não há cliente conectado nem estado a desfazer.
