# ENTREGA
Versão 72f20d862fd81366

## Resultado
- C1/C2 · R01 · A configuração retorna `requerReativacao` quando o perfil ativo diverge do emissor disponível ou deixa de estar disponível. Nesse caso, `ativa` retorna falso e `ambiente` informa o perfil atual. A reativação explícita vincula os próximos pagamentos ao perfil atual. As notas antigas mantêm o vínculo original e a proteção contra troca de emissor.
- C1 · O contrato inclui o campo obrigatório e as orientações foram corrigidas.
- C3 · O cenário altera a série persistida, confere o aviso e reativa antes de emitir. O teste Go cobre a comparação de documento, ambiente e série normalizada.

## Verificações
- Raiz · `Get-ChildItem backend/internal/fiscal -Filter *.go | ForEach-Object { gofmt -w $_.FullName }` · concluído.
- `backend/` · `go vet ./internal/fiscal/...` · passou.
- `backend/` · `go test -count=1 ./internal/fiscal/...` · passou.
- `backend/` · `node --check qa/cenarios/fiscal.mjs` · passou.
- `backend/` · `node -e "JSON.parse(require('fs').readFileSync('api/partes/fiscal.json','utf8')); console.log('JSON válido')"` · passou.
- Raiz · `git diff`, `git diff --cached` nos caminhos da ficha e leitura dos arquivos novos · concluídos.

## Devolução e limites
- R01 · A leitura comparava somente a disponibilidade do perfil. Agora compara também documento, ambiente e série vinculados à configuração. O aviso exige nova ativação explícita.
- O cenário HTTP e a migração aguardam a integração PostgreSQL/Docker do Codex. Não foram executados nesta rodada conforme os limites do lote.
