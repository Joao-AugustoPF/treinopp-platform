# 035 · Contratos de alunos e planos do painel

Leia o [acordo comum](../../lotes/012-retirada/integracao.md). Escopo exclusivo de escrita em `src/features/alunos/`, `src/features/gym-plans/`, `src/types/`, `qa/painel/alunos.test.mjs`, `qa/painel/financeiro.test.mjs`, `qa/painel/cadastros.test.mjs`.

- C1 · As rotas Next antigas saíram. Limpe os tipos e adaptadores sem consumidor em alunos, gym-plans e src/types. Exemplos incluem o plano fictício com zeros em alunos-dados, o contrato recursivo de aluno, histórico de Stripe, pagamentos legados e tipos de redes sociais do template. Use o modelo do OpenAPI na fronteira. Preserve nomes usados pelas tabelas e formulários reais e pelo restante do sistema. Não remova exibição de informações reais.
- C2 · Remover campos ou validação fictícia de academia dentro dos formulários e filtros, mantendo sempre o vínculo atual antes de montar o caminho e as chaves de cache. Preserve a paginação, contagem, ordenação, convites, autorização por usuário e validação de preços em centavos. Não substituir dados de plano ou mensalidade por um placeholder. Confira o contrato financeiro atual e a distinção entre editar um plano e alterar uma assinatura.
- C3 · Teste mapeamento, valores opcionais, visibilidade, rejeição de payload inválido e isolamento de consultas com os utilitários puros. Preserve os testes anteriores ajustando mocks obsoletos quando necessário. Não altere outros fluxos ou a aparência das páginas. Não faça ainda a migração de Material UI.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 035`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
