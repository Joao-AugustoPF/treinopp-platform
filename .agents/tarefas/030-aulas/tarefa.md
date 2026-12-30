# 030 · Grade, reservas e presença

Leia o [acordo comum](../../lotes/010-treinamento/integracao.md). Escopo exclusivo de escrita em `src/features/aulas/`, `src/app/(private)/aula/`, `qa/painel/aulas.test.mjs`.

- C1 · Preserve o layout e as telas de aulas incluindo cards, filtros, listagem paginada, estados de aula e cadastro com opções reais de treinador. Use intervalos de consulta permitidos e busca no servidor. Permita editar datas, tipo, local, capacidade e status de acordo com o papel e o contrato. Cancelar somente com confirmação. Respeitar status calculado e privacidade. Os endpoints estão em backend/internal/agenda e backend/qa/cenarios/aulas.mjs.
- C2 · Abrir detalhe da aula com vagas e reservas, aluno pesquisável e confirmação para nova reserva da equipe. Permitir cancelamento individual e marcação de presença. Preserve histórico. Nunca duplique efeito no segundo clique, reenvio ou perda da resposta. Use Idempotency-Key estável para cada tentativa de reserva que precise de retry. Recarregue ocupação real após ação e conflito. Trate agenda sobreposta, limite do aluno, lotação, aula cancelada, erro de rede, acesso cruzado, conflitos e autorização por academia e treinador. 
- C3 · Teste cálculo de fuso, datas, estado da aula e vagas, preparação de payload, permissões e repetição. Não deixe simuladores e hooks de SDK sem consumidores. Mantenha tipos legados exigidos fora de seu escopo até limpeza global.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 030`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
