# ENTREGA
Versão da39a0d3de08a3d0

## Resultado
- C3 · I02 · O cenário fiscal omite a propriedade opcional `cpf` no PUT do aluno. Confere `dados_pendentes`, ausência de envio e emissão após restaurar os dados.

## Verificações
- Raiz · `gofmt -l` nos arquivos Go próprios · sem saída.
- `backend/` · `go vet ./internal/fiscal/...` e `go test -count=1 ./internal/fiscal/...` · passaram.
- `backend/` · `node --check qa/cenarios/fiscal.mjs` e `JSON.parse` de `api/partes/fiscal.json` · passaram.
- Raiz · `git diff` e `git diff --cached` no cenário, leitura do arquivo · concluídos.

## Devolução e limites
- I02 · A representação sem CPF atende ao schema do PUT e permite ao backend gravar NULL. A contagem de pedidos é verificada antes da restauração e após a retomada.
- A QA integrada permanece para a rodada do Codex. Nenhum servidor ou Docker foi iniciado.
