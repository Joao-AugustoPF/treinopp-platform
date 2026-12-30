# ENTREGA
Versão 08a19dc46d07cf6a

## Resultado
- C1 · GET, PUT e DELETE administrativos verificam a conta e o número na Graph, cifram o token por academia com AES-GCM e removem a credencial ao revogar. O PUT rotaciona a credencial. Migração 021 e testes de cifra e consulta Graph em internal/whatsapp.
- C2 · Webhook público valida desafio e HMAC sobre o corpo bruto. A transação associa apenas WABA e número ativos, deduplica mensagens, identifica aluno inequívoco, preserva histórico, avança estado por horário e registra opt-out. Testes Go de assinatura, desafio, telefone e mídia, e cenários de integração em qa/cenarios/whatsapp.mjs.
- C3 · O envio verifica vínculo, função, atribuição, janela de 24 horas, canal e opt-out. A reserva fica gravada antes da Graph, com conflito para conteúdo divergente e sem reenvio após resultado incerto. A função EnviarTemplate transmite modelos aprovados e retorna o identificador do provedor. O cenário cobre permissões, repetição, falha e janela.
- C4 · O provedor local de qa/whatsapp.mjs expõe conexão, mensagens e status assinados. O cenário cobre isolamento, unicidade, duplicação, associação, desconhecido, estados e revogação.

## Verificações
- backend/ · gofmt -w nos arquivos Go de internal/whatsapp e gofmt -l internal/whatsapp · sem arquivos pendentes.
- backend/ · go vet ./internal/whatsapp · passou.
- backend/ · go test -count=1 ./internal/whatsapp · passou.
- backend/ · node --check qa/whatsapp.mjs e node --check qa/cenarios/whatsapp.mjs · passaram.
- backend/ · JSON.parse de api/partes/whatsapp.json · válido.
- raiz · node .agents/fluxo.mjs conferir 048 · versão acima. Conferidos git diff, git diff --cached e status no escopo. Os arquivos da tarefa estão novos e sem estágio.

## Interfaces e limites
- (*whatsapp.Servico).EnviarTemplate(ctx, db, academia, telefone, nome, idioma, parametros) retorna (string, error). O chamador deve registrar e garantir a idempotência da operação de negócio. A função exige canal ativo e respeita opt-out.
- Para distribuição futura, wa_conversas contém academia_id, canal_id, telefone, aluno_id, responsavel_id (usuário da equipe), estado, ultima_entrada e encerrada_em. wa_mensagens contém direção, autoria, chave, provedor_id e estado. As FKs compostas preservam o isolamento.
- A revogação remove a credencial local. A revogação no painel da Meta depende do titular da credencial.
- O cenário com PostgreSQL e provedor local não foi executado nesta rodada por orientação do lote. A integração obrigatória permanece com o Codex e precisa passar antes da aprovação do lote.
