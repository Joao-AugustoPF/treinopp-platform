# ENTREGA
Versão bbbb7071f99a8b82

## Resultado
- C1 · `internal/caixa/caixa.go` calcula recebimentos e estornos pelo instante local, despesas ativas pela data civil e mensalidades abertas por vencimento. A exclusão por existência de pagamento ativo evita duplicar saldos após estornos.
- C2 · Rotas restritas a admin, despesas paginadas e cancelamento lógico com autor. A chave única por academia e a transação impedem duplicidade e detectam divergência. Migração 020 e contrato em `api/partes/caixa.json`.
- C3 · `caixa_test.go` cobre validação e ausência de identidade. `qa/cenarios/caixa.mjs` cobre permissões, duas academias, datas, concorrência, cancelamento, pagamento e estorno reais no ensaio integrado.

## Verificações
- raiz · gofmt -w nos dois arquivos Go próprios · concluído.
- backend · go vet ./internal/caixa · passou.
- backend · go test -count=1 ./internal/caixa · passou.
- backend · node --check qa/cenarios/caixa.mjs · passou.
- backend · node -e "JSON.parse(require('fs').readFileSync('api/partes/caixa.json','utf8'))" · passou.
- raiz · git diff e git diff --cached dos caminhos próprios · sem diferenças rastreadas, arquivos novos lidos.
- raiz · node .agents/fluxo.mjs conferir 047 · versão acima.

## Devolução e limites
- O cenário integrado e as migrações dependem da integração pelo Codex com PostgreSQL isolado. Nenhum serviço foi iniciado nesta rodada.
