# 081-atendimento · Configuração do atendimento e automações

C1. Rever Configuração do atendimento em todas as seções, conexão de WhatsApp, canais e distribuição, respostas rápidas e formulários. Tornar estados e ações reconhecíveis, links de ida e volta evidentes e válidos. Preservar todos os provedores, restrições e confirmações de risco.
C2. Rever Automações, regras, consentimentos, histórico e diálogos. Organização coerente, filtros usáveis e campos claros. Ler backend/qa/navegador/atendimento.mjs. Manter todos os rótulos e controles necessários disponíveis nesse fluxo. Nenhuma comunicação real, sem mudanças na regra de envio.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/canais.test.mjs qa/painel/automacoes.test.mjs qa/painel/atendimento.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
