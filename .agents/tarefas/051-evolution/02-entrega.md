# ENTREGA
Versão 7760a4dec1149538

## Resultado
- C2/C3 · A sincronização distingue vínculo ativo ausente de conflito de número. O webhook responde 401 para instância sem vínculo e preserva 409 quando o número já pertence a outro canal.
- I01 · A causa era a conversão indiscriminada de errConflito em 401 no evento connection.update. O erro de vínculo agora tem identificação própria. O cenário de unicidade já verifica 409 e o cenário Evolution ganhou a verificação de connection.update após logout com 401.

## Verificações
- backend/ · gofmt -w internal/whatsapp e gofmt -l internal/whatsapp · concluídos, nenhuma saída na conferência.
- backend/ · go vet ./internal/whatsapp · aprovado.
- backend/ · go test -count=1 ./internal/whatsapp · aprovado.
- backend/ · node --check qa/evolution.mjs, node --check qa/cenarios/evolution.mjs e node --check qa/cenarios/whatsapp.mjs · aprovados.
- backend/ · JSON.parse de api/partes/whatsapp.json · válido.
- backend/ · git diff e git diff --cached no escopo · sem diferenças rastreadas.
- Raiz · node .agents/fluxo.mjs conferir 051 · versão acima.

## Devolução e limites
- I01 · A reprodução de integração foi registrada pelo Codex. O cenário de PostgreSQL e HTTP deve ser repetido na integração pelo coordenador. Nenhum servidor foi iniciado nesta rodada.
