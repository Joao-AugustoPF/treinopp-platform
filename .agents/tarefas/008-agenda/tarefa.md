# 008 · Aulas, reservas e presença

Leia o [acordo comum](../../lotes/003-operacao/integracao.md). Escopo exclusivo de escrita em `backend/internal/agenda/`, `backend/db/migrations/006_agenda.up.sql`, `backend/db/migrations/006_agenda.down.sql`.

- C1 · `POST /aulas` por admin ou recepcao com `{nome,treinadorId,inicio,fim,capacidade,local}`. Capacidade positiva, horário válido, treinador da academia. `GET /aulas?inicio=...&fim=...` para membro ativo, filtro de intervalo e vagas disponíveis em `vagas`. Não expor outros alunos. Datas em RFC3339.
- C2 · `POST /aulas/{aulaId}/reservas` com corpo `{}` pelo aluno vinculado ou `{alunoId}` por admin/recepcao. Suportar cabeçalho `Idempotency-Key` para reenvio. Repetição idêntica devolve mesmo id sem novo efeito, chave reutilizada com outros parâmetros gera 409. Transação com bloqueio da aula e restrição de uma reserva ativa por aluno e aula. Duas contas disputando a última vaga recebem 201 e 409. Impedir reserva após início. `GET /aulas/{aulaId}/reservas` para recepção, admin e treinador da aula.
- C3 · `DELETE /reservas/{reservaId}` pelo titular ou admin/recepcao antes do início, 204. Repetição não libera vaga extra. `PUT /reservas/{reservaId}/presenca` por admin, recepcao ou treinador da aula confirma presença, registra ator e instante. Responder 204, repetir sem duplicar. Proibir cancelamento com presença, confirmar reserva cancelada ou agir em outra academia. Para o piloto aceitar check-in antecipado pela equipe. Sem política de tolerância adicional.
- C4 · Testes de validação, repetição e conflito. Preparar handlers para o ensaio de concorrência do Codex.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 008`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
