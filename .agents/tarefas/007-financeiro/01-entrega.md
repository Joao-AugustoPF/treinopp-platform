# ENTREGA
Versão 0cdea7597d67dd71

## Resultado
- C1 · Planos e assinaturas em `internal/financeiro/planos.go` validam valores, duração e data civil. A assinatura copia as condições do plano por academia.
- C2 · Geração transacional usa chave única por assinatura e competência. Repetições retornam o mesmo ID. `TestVencimento` cobre meses curtos, ano bissexto e limites. Listagens verificam equipe ou titular e calculam estado no fuso da academia.
- C3 · Baixa manual aceita pix ou dinheiro. Bloqueio da mensalidade e índice único impedem duas baixas ativas. Estorno preserva o pagamento e motivo. Histórico tem autorização por academia e titular.
- C4 · `cmd/api/config.go` registra financeiro, agenda e treinos no mux autenticado. Testes cobrem datas, limites, formas, entradas inválidas e falta de identidade. README documenta rotas e execução.

## Verificações
- `backend/` · `gofmt -l internal/financeiro cmd/api/config.go` · sem saída.
- `backend/` · `go test -count=1 ./internal/financeiro ./cmd/api` · passou.
- `backend/` · `go vet ./internal/financeiro ./cmd/api` e `go build ./...` · código 0.
- Raiz · `node .agents/fluxo.mjs conferir 007` · versão 0cdea7597d67dd71.

## Limites
- A concorrência e as migrações em PostgreSQL real serão verificadas na integração do lote. Nenhum pagamento externo é executado.
