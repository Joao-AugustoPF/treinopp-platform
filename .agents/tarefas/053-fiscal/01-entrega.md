# ENTREGA
Versão ebbac641e2834692

## Resultado
- C1 · Rotas administrativas em `internal/fiscal/http.go` configuram planos ativos do espaço, exigem perfil para ativação e listam e reprocessam notas sem expor documentos ou XML. Contrato em `api/partes/fiscal.json`. Cenário HTTP cobre autorização, filtro, paginação e isolamento.
- C2 · Migração 025 enfileira pagamentos confirmados elegíveis na transação, sem retroatividade, com FK composta e unicidade. O estorno bloqueia notas ainda não enviadas e sinaliza revisão para envio incerto ou emissão. Nenhuma chamada externa ocorre na baixa ou sob trava de pagamento.
- C2 · `processamento.go` reserva número por documento, ambiente e série normalizada, persiste a DPS assinada e usa reserva temporária com controle de execução. Consulta resultados incertos antes de reenviar a mesma DPS. Na rejeição confirmada, a retomada manual consulta primeiro e permite corrigir o tomador com o mesmo número e ID. Limite de oito tentativas automáticas, espera crescente e recuperação de reservas expiradas.
- C3 · `Processar` percorre lote finito. Cenário `qa/cenarios/fiscal.mjs` cobre elegibilidade, exclusão, estorno, concorrência, rejeição, dados ausentes e perda de resposta. Testes Go cobrem dados obrigatórios, orientação e limites.
- Painel · Mostrar pendente/enviando como aguardando, dados_pendentes/rejeitada como correção, incerta como consulta, emitida com chave e bloqueada como estorno. `precisaRevisao` indica revisão fiscal. Exibir `orientacao` e oferecer reprocessamento quando aplicável.

## Verificações
- Raiz · `Get-ChildItem backend/internal/fiscal -Filter *.go | ForEach-Object { gofmt -w $_.FullName }` · concluído.
- `backend/` · `go vet ./internal/fiscal/...` · passou.
- `backend/` · `go test -count=1 ./internal/fiscal/...` · passou.
- `backend/` · `node --check qa/cenarios/fiscal.mjs` · passou.
- `backend/` · `node -e "JSON.parse(require('fs').readFileSync('api/partes/fiscal.json','utf8')); console.log('JSON válido')"` · passou.
- Raiz · `git diff`, `git diff --cached` e leitura dos arquivos novos no escopo · sem alterações rastreadas nesses caminhos.

## Limites e integração
- O cenário HTTP e as migrações aguardam a integração PostgreSQL/Docker do Codex. Não foram executados nesta rodada por limite do lote.
- A data da DPS usa o dia da emissão no fuso da academia, evitando competência futura para pagamento adiantado. A competência financeira permanece no histórico. Validar essa escolha fiscal em homologação.
- Perfil alterado exige nova ativação explícita para a nova fila. Notas antigas exigem restaurar o emissor original. Emissão incerta após o limite, rejeição persistente, perfil indisponível e estorno durante ou após envio exigem ação manual.
