# 064 · Registrar a conferência do atendimento no navegador

Leia o [acordo comum](../../lotes/022-navegacao/integracao.md). Escopo exclusivo de escrita em `backend/qa/navegador/atendimento.mjs`.

- C1 · Torne reexecutável o roteiro do coordenador que passou na integração de 021. O coordenador fornecerá o caminho temporário de leitura ou o corpo do roteiro na mensagem do pedido. Ele é um rascunho de QA com dados sintéticos, pronto para usar com o `contexto.mjs` existente. Revise, mantenha as verificações reais, use nomes claros e formate o novo arquivo no padrão do projeto. Evite simular o frontend ou fazer esperas fixas. Não altere as portas de desenvolvimento.
- C2 · Preserve a validação do pareamento simulado, atendimento do titular, consentimento, uma única automação após nova rodada, resposta rápida e sugestão editada sem envio antes da decisão humana, troca para o canal oficial e as conferências visuais em `ver`. Só use os simuladores locais do contexto. Não grave segredos nos logs ou nas capturas. Verifique no código os nomes e ações que dependem do painel. Evite refatorações que criem camadas de repasse.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 064` e `node .agents/fluxo.mjs conferir 064` na raiz.
