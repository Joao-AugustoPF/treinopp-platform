# ENTREGA
Versão 3775af082dacf47d

## Resultado

- C1 · `internal/ia/provedor.go` envia uma solicitação por chamada, sem ferramentas, com prazo e redirecionamentos bloqueados. Os testes de transporte em memória verificam os dois protocolos e recusam erros, truncamento, recusa, ausência de texto e limites excedidos.
- C2 · `servico.go` e a migração 022 mantêm opções inicialmente desabilitadas, liberação determinística por percentual ou piloto e contagens diárias UTC. A reserva transacional limita chamadas concorrentes e registra apenas contagens. `TestPolitica` verifica seleção e disponibilidade. O cenário HTTP verifica configuração, acesso cruzado e cota exibida.
- C3 · `(*Servico).Gerar(ctx, db, academia, usuario, finalidade, instrucao, entrada)` verifica vínculo ativo, papel, finalidade, opções e limites. `ia.ErroHTTP(w, err)` sanitiza erros. A entrada segue separada da instrução e é tratada como não confiável. Não há endpoint de geração nem envio automático.
- C4 · `TestIntegracaoCotaPostgres` cobre reserva concorrente, isolamento, papéis e liberação no PostgreSQL temporário da QA. `qa/ia.mjs` expõe `iniciarIA()`, `env`, `close()`, `enfileirar(provedor, texto)` e `chamadas` com filas independentes para `openai` e `anthropic`. Os endpoints de configuração estão em `api/partes/ia.json`.

## Verificações

- `backend/` · `gofmt -w` nos arquivos Go próprios e `gofmt -l` nos mesmos arquivos · formatação aplicada, sem pendências.
- `backend/` · `go vet ./internal/ia` e `go test -count=1 ./internal/ia` · passaram com `GOPROXY=off` e `GOSUMDB=off`.
- `backend/` · `node --check qa/ia.mjs` e `node --check qa/cenarios/ia.mjs` · passaram.
- `backend/` · `node -e "JSON.parse(require('node:fs').readFileSync('api/partes/ia.json','utf8')); console.log('JSON válido')"` · passou.
- Raiz · `node .agents/fluxo.mjs conferir 049` · versão acima. `git diff` e `git diff --cached` restritos ao escopo sem alterações rastreadas, pois os arquivos próprios são novos. Conteúdo dos arquivos novos revisado.

## Devolução e limites

- A integração PostgreSQL e o cenário HTTP ainda precisam ser executados pelo Codex no ensaio do lote. O teste PostgreSQL foi ignorado no teste unitário local, conforme a proteção `IA_TESTE_ISOLADO`.
- `ia.Novo()` usa `IA_RESPOSTAS_PERCENTUAL` com padrão 0, `IA_RESPOSTAS_PILOTO` como IDs separados por vírgulas e `IA_LIMITE_DIARIO` com padrão 100, entre 1 e 100000. Provedores exigem chave e modelo nas variáveis da ficha.
- A cota conta toda chamada admitida, inclusive falhas. As opções GET/PUT usam `/v1/academias/{id}/ia/configuracao` com `provedor`, `respostasHabilitadas` e `treinosHabilitados`. O retorno inclui `provedoresDisponiveis`, `cotaRestante` e `respostasLiberadas`.
- Nenhum provedor externo foi chamado. Sem servidor HTTP ou Docker nesta rodada individual.
