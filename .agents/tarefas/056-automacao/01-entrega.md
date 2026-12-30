# ENTREGA
Versão 7f6efca422d5bc79

## Resultado
- C1 · Configuração administrativa com regras independentes, horário local, texto Evolution e parâmetros fixos Cloud. Consentimento registrado por telefone e autor, com revogação e bloqueio por SAIR/PARAR. Validação em `automacao_test.go` e cenário `automacao.mjs`.
- C2 · Fila PostgreSQL com unicidade por telefone, motivo e fato, reserva durável antes do envio, revalidação de canal, geração, configuração, pagamento e consentimento. Histórico e recibos usam `wa_mensagens`. A migração impede reversão com dados de automação.
- C3 · Testes Go de regras, parâmetros e consentimento passaram. Cenário HTTP cobre Evolution, Cloud, horário e fuso, intervalo, revogação, opt-out, concorrência, pagamento, troca de canal e resultado incerto. Inclui `rodada('mensagens')`.

## Verificações
- `backend/` · `gofmt -w internal/whatsapp/automacao.go internal/whatsapp/consentimento.go internal/whatsapp/agendador.go internal/whatsapp/automacao_test.go` · concluído. `gofmt -l` nos mesmos arquivos sem saída.
- `backend/` · `go vet ./internal/whatsapp` · passou.
- `backend/` · `go test -count=1 ./internal/whatsapp` · passou.
- `backend/` · `node --check qa/cenarios/automacao.mjs` · passou.
- `backend/` · `node -e "const c=JSON.parse(require('fs').readFileSync('api/partes/automacao.json','utf8')); console.log(Object.keys(c.paths).length+' caminhos válidos')"` · 4 caminhos válidos.
- Raiz · `git diff --check -- <arquivos da ficha>` e `git diff --cached --stat` · sem saída. Os arquivos da ficha estão novos e sem estágio.

## Devolução e limites
- A integração PostgreSQL e HTTP com provedores simulados ficou para o Codex. Nenhum servidor ou Docker foi iniciado nesta tarefa.
- Em canal oficial, regras ativas exigem nome e idioma. Uma troca para Cloud com regra incompleta retorna conflito na execução administrativa. O agendador ignora essa regra até a configuração ser corrigida.
- A reserva confirmada antes da chamada externa permanece incerta em caso de queda. A revalidação imediatamente anterior ao serviço usa a geração do canal e o próprio serviço confere canal e opt-out.
