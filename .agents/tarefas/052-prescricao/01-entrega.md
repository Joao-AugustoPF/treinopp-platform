# ENTREGA
Versão 2f944671baf0d7c7

## Resultado
- C1 · `backend/internal/treinos/ia.go` registra POST `/v1/academias/{id}/ia/treinos`. Confere vínculo, cadastro ativo do treinador, responsabilidade pelo aluno ativo e catálogo MoveKit do espaço. Seleciona até 18 candidatos por grupos musculares, objetivo e nível. Objetivos e orientações usam opções fechadas documentadas no OpenAPI, evitando texto livre e identificadores. `TestEntradaTreinoIA` e `TestSelecionarCandidatosTreinoIA` cobrem validação e seleção.
- C2 · Usa `ia.Servico.Gerar` com finalidade `treino` e instrução fixa. O parser exige JSON estrito, IDs selecionados distintos, limites conservadores e ausência de carga, links e marcação. Revalida com `modelo.valido`, retorna nomes locais e carga zero. Não grava modelo ou treino. `TestInterpretarTreinoIA` cobre sucesso e respostas inválidas.
- C3 · `backend/qa/cenarios/prescricao-ia.mjs` cobre os dois provedores locais, seleção automática, respostas inválidas e fora do catálogo, acesso cruzado, cadastro inativo, configuração, cota e ausência de gravação antes da revisão. O cenário modifica e grava a sugestão pelas rotas existentes. A execução HTTP com PostgreSQL fica na integração do Codex.

## Verificações
- `backend/` · `gofmt -w internal/treinos/ia.go internal/treinos/ia_test.go` e `gofmt -l` nos dois arquivos · sem pendências.
- `backend/` · `go vet ./internal/treinos` · passou.
- `backend/` · `go test -count=1 ./internal/treinos` · passou.
- `backend/` · `node --check qa/cenarios/prescricao-ia.mjs` · passou.
- `backend/` · `node -e "JSON.parse(require('fs').readFileSync('api/partes/prescricao-ia.json','utf8'))"` · passou.
- Raiz · `git diff` e `git diff --cached` nos quatro caminhos · sem alterações rastreadas ou no índice. Os quatro arquivos novos foram lidos integralmente.
- Raiz · `node .agents/fluxo.mjs conferir 052` · versão acima.

## Devolução e limites
- O cenário HTTP depende do ensaio integrado `node qa/testar.mjs`, reservado ao coordenador. Nenhum servidor ou contêiner foi iniciado nesta rodada.
- A interface aceita objetivos `forca`, `hipertrofia`, `resistencia`, `condicionamento`, `mobilidade`, `geral` e orientações opcionais `movimentos_controlados`, `priorizar_tecnica`, `progressao_gradual`, `atencao_amplitude`. A resposta é `{modelo}` e cada exercício inclui `nome` para edição no formulário.
- Não foram alterados frontend, serviços de IA, registros compartilhados ou recursos externos.
