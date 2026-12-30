# 020 · Perfil, comunidade e progresso

Leia o [acordo comum](../../lotes/007-produto/integracao.md). Escopo exclusivo de escrita em `backend/internal/social/`, `backend/db/migrations/014_social.up.sql`, `backend/db/migrations/014_social.down.sql`, `backend/api/partes/social.json`, `backend/qa/cenarios/social.mjs`.

- C1 · Leia os tipos, serviços e telas de comunidade, perfil e progresso em C:/src/treinup-app para preservar os fluxos atuais. Perfil próprio, atualização e preferências de privacidade. Respeitar visibilidade e evitar publicar dados internos ou de outros usuários. O login permanece no Keycloak. Não criar contas paralelas.
- C2 · Feed paginado por academia, publicação, edição e exclusão com autoria e mídia opcional, curtidas idempotentes e estado individual, treinadores de destaque e seguir ou deixar de seguir. Incluir comentários se a tela os usa. Contagens corretas e isolamento entre academias. Evitar N+1.
- C3 · Métricas e avaliações físicas do aluno, histórico e gravação real com data, tipo e unidade definidos, leitura privada do titular e autorização explícita para profissional responsável. Mantenha os dados sensíveis isolados de agenda e feed. Suporte as funcionalidades de `src/services/progress.ts`, sem valores simulados ou IDs padrão.
- C4 · Cenários completos com 2 academias, aluno e outro aluno, treinador autorizado e não autorizado, ocultação de dados, escrita sem autorização e reexecução de ação social. Documente como o cliente consome as preferências e os limites.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 020`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
