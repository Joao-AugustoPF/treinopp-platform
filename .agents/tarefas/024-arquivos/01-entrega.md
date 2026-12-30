# ENTREGA
Versão 8d4a7445ad2bf797

## Resultado
- C1 · `internal/arquivos` recebe imagens e vídeos com limites e validação de conteúdo, guarda bytes privados e emite capacidades de cinco minutos. A leitura aceita Range e usa no-store e nosniff. Testes de tipos e estruturas em `arquivos_test.go` e cenários de upload, expiração e limpeza em `qa/cenarios/arquivos.mjs`.
- C2 · Perfis e publicações validam proprietário e academia, com chaves estrangeiras compostas. Links respeitam a privacidade e o vínculo ativo do autor. Vídeos novos do catálogo devem pertencer ao responsável pela alteração. A atribuição copia o vídeo para a prescrição. Cenários cobrem referências cruzadas, terceiros, revogação e cópia.
- C3 · Migração 016 com reversão, registro na composição, contratos das operações e do vídeo na prescrição, validação binária no verificador e dados de mídia reais no QA social. Uso documentado em `internal/arquivos/README.md`.

## Verificações
- `backend/` · `gofmt -w internal/arquivos internal/catalogo` · concluído.
- `backend/` · `go vet ./internal/arquivos/... ./internal/social/... ./internal/catalogo/... ./internal/treinos/... ./cmd/api/...` · passou.
- `backend/` · `go test -count=1 ./internal/arquivos/... ./internal/social/... ./internal/catalogo/... ./internal/treinos/... ./cmd/api/...` · cinco pacotes passaram.
- `backend/` · `node --check` nos scripts alterados, leitura dos JSON de arquivos e treinos · passaram.
- `backend/` · `node --test api/contrato.test.mjs` · 3 testes passaram.
- Raiz · `node .agents/fluxo.mjs conferir 024` · versão acima.

## Devolução e limites
- A integração com PostgreSQL descartável, a reversão da migração e o QA de conjunto ficam para o Codex, conforme o acordo.
- O coordenador acrescentará `videoId` aos schemas existentes `NovoExercicio` e `Exercicio` em `api/partes/cadastro.json` na integração. Os arquivos derivados do OpenAPI e dos clientes serão gerados pelo coordenador.
- Links já emitidos permanecem válidos até expirar. Novos links exigem visibilidade atual. A limpeza ocorre no próximo envio da academia após 24 horas sem referência.
