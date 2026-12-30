# ENTREGA
Versão b1b39d963726a140

## Resultado
- I01 · Na reabertura por entrada, o modo manual preserva o responsável quando o vínculo e a elegibilidade continuam válidos e ele está disponível. Se a escolha deixou de ser válida, a conversa volta à fila. Os modos automáticos continuam redistribuindo.
- I01 · A reabertura explícita continua passando sem responsável para a distribuição e retorna à fila no modo manual. O cenário atendimento.mjs verifica reabertura por entrada com responsável disponível e indisponível, além da ação explícita.

## Verificações
- raiz · gofmt -w e gofmt -l nos quatro arquivos Go próprios · formatados, lista vazia.
- raiz · node --check backend/qa/cenarios/atendimento.mjs · passou.
- raiz · parse JSON de backend/api/partes/atendimento.json · passou.
- backend/ · go vet ./internal/whatsapp · passou.
- backend/ · go test -count=1 ./internal/whatsapp · passou.
- raiz · node .agents/fluxo.mjs conferir 054 · passou, versão acima. Conferidos os arquivos próprios, git diff e git diff --cached.

## Devolução e limites
- I01 · A distribuição manual descartava o responsável ao reabrir por mensagem. A correção revalida elegibilidade e disponibilidade sob bloqueio e mantém a escolha válida. A integração PostgreSQL e os provedores simulados ficam para a rodada do Codex.
