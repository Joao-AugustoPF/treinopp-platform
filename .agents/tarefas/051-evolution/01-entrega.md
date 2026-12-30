# ENTREGA
Versão 633bd24260aa79c6

## Resultado
- C1 · Configuração Evolution independente do oficial, validação de origem e segredo, transporte com limites e sem redirecionamento. A migração 024 distingue provedores, preserva canais e impede dois canais ativos do mesmo número. Testes de configuração e transporte em evolution_test.go.
- C2 · Pareamento reservado por nome aleatório persistido, recuperação por consulta, QR PNG validado, verificação e sincronização do número, bloqueio de troca de provedor e revogação local no logout. O envio também confirma o número remoto. Cenário qa/cenarios/evolution.mjs cobre recuperação, isolamento, conflito e desligamento.
- C3 · Webhook verifica HMAC por academia e instância, descarta grupos, ecos e identificadores sem telefone válido, reutiliza entrada, opt-out, deduplicação e recibos do oficial. EnviarPorCanal exige o canal esperado. A assinatura está documentada no contrato e no código. Testes de assinatura, entradas, recibos e erros em evolution_test.go.
- C4 · Mock local em qa/evolution.mjs e cenários Evolution e oficial adaptados. Cobrem acesso cruzado, replay, atribuição, falha de envio, janela exclusiva do oficial e canal anterior.

## Verificações
- backend/ · gofmt -w internal/whatsapp e gofmt -l internal/whatsapp · concluídos, nenhuma saída na conferência.
- backend/ · go vet ./internal/whatsapp · aprovado.
- backend/ · go test -count=1 ./internal/whatsapp · aprovado.
- backend/ · node --check qa/evolution.mjs, node --check qa/cenarios/evolution.mjs e node --check qa/cenarios/whatsapp.mjs · aprovados.
- backend/ · JSON.parse de api/partes/whatsapp.json · válido.
- backend/ · git diff e git diff --cached no escopo · sem diferenças rastreadas; arquivos novos permanecem não rastreados.
- Raiz · node .agents/fluxo.mjs conferir 051 · versão acima.

## Devolução e limites
- Integração com PostgreSQL e serviços locais reservada ao Codex. O cenário de integração não foi executado nesta rodada.
- A reversão da migração 024 recusa a presença de histórico Evolution, pois o esquema anterior não o representa.
- O serviço de mensagens precisa de EVOLUTION_URL, EVOLUTION_API_KEY, EVOLUTION_WEBHOOK_ORIGIN e EVOLUTION_WEBHOOK_SECRET para habilitar Evolution. Não houve chamada externa.
