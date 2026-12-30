# Agenda

As rotas usam o prefixo `/v1/academias/{id}` e exigem vínculo ativo. Datas e horários de aula e consulta usam RFC3339 com fuso. Os instantes são armazenados em `timestamptz` e retornados em UTC.

| Rota | Acesso e resultado |
| --- | --- |
| `POST /aulas` | Admin ou recepção. Recebe `{nome,treinadorId,inicio,fim,capacidade,local}`, com `tipo` e `status` opcionais. Retorna 201 com `{id}`. O treinador deve estar ativo na academia. |
| `GET /aulas?inicio=...&fim=...` | Qualquer membro ativo. Lista aulas que cruzam o intervalo, em ordem de início e id. Aceita filtros `q`, `tipo`, `status` e `treinadorId`. Com `proximas=true`, retorna somente aulas futuras agendadas ou confirmadas com início no intervalo, antes da paginação. |
| `GET /aulas/{aulaId}` | Consulta a aula, suas vagas, tipo, status e datas de criação e alteração. |
| `PUT /aulas/{aulaId}` | Admin ou recepção. Substitui os dados de uma aula futura sem presença. A capacidade não pode ficar abaixo da ocupação. |
| `DELETE /aulas/{aulaId}` | Admin ou recepção. Retorna a aula com status `cancelled`. Cancela reservas sem presença e preserva os registros de presença. |
| `POST /aulas/{aulaId}/reservas` | Aluno vinculado envia `{}`. Admin ou recepção envia `{alunoId}`. Retorna 201 com `{id}` ou 200 na repetição idêntica. |
| `GET /aulas/{aulaId}/reservas` | Admin, recepção ou treinador da aula. Inclui nome do aluno, reservas canceladas e indicação de presença. |
| `DELETE /reservas/{reservaId}` | Titular, admin ou recepção. Retorna 204, inclusive ao repetir um cancelamento concluído. Impedido após o início ou com presença. |
| `PUT /reservas/{reservaId}/presenca` | Admin, recepção ou treinador da aula. Retorna 204 e preserva o primeiro registro de ator e instante. Aceita check-in antecipado. |

As listas aceitam `page` a partir de 0 e `pageSize` de 1 a 100, com padrão 10. Retornam `{items,total}`.

`Idempotency-Key` é opcional na criação de reserva. A chave identifica uma solicitação por academia e usuário solicitante. Reutilizá-la com aula, aluno ou forma de seleção diferentes retorna 409. A chave permanece associada à reserva original mesmo após cancelamento. Sem chave, uma segunda reserva ativa para o mesmo aluno e aula retorna 409.

Criação, cancelamento e presença bloqueiam a linha da aula em transação. A restrição de reserva ativa e a chave única de presença protegem as repetições. As referências compostas impedem associações entre academias. O acesso em nome próprio depende do aluno vinculado à identidade autenticada, inclusive quando a conta também tem papel de treinador.

O aluno precisa estar ativo para reservar. O bloqueio da linha do aluno serializa a verificação de `max_reservas` entre aulas. O valor zero indica ausência de limite. As faixas de aulas e avaliações são mantidas por gatilhos e protegidas por uma restrição de exclusão por academia e treinador.

Os tipos são `yoga`, `funcional` e `outro` (padrão). O status informado pode ser `scheduled` ou `confirmed`. A consulta deriva `in_progress` e `completed` do horário, preservando `cancelled`.

## Disponibilidade semanal e agenda do treinador

| Rota | Acesso |
| --- | --- |
| `GET /treinadores/{treinadorId}/disponibilidade` | Admin, recepção ou próprio treinador. Retorna `{fuso,horarios}`. |
| `PUT /treinadores/{treinadorId}/disponibilidade` | Admin ou próprio treinador substitui os horários com `{horarios:[...]}`. Uma lista vazia remove a disponibilidade semanal. |
| `GET /treinadores/{treinadorId}/horarios-disponiveis?data=YYYY-MM-DD` | Membro ativo consulta horários livres futuros na data local. Retorna `{fuso,items,total}`, com `inicio,fim,local`. Não inclui dados de alunos. |
| `GET /treinadores/{treinadorId}/agenda?inicio=...&fim=...` | Admin, recepção ou próprio treinador consulta aulas e avaliações no intervalo. |

Cada horário semanal contém `diaSemana` (0 a 6, domingo primeiro), `inicioMinuto`, `fimMinuto`, `duracaoMinutos`, `intervaloMinutos` e `local`. Os minutos são contados desde a meia-noite no fuso da academia. A agenda retorna `{items,total}` com `id,tipo,inicio,fim,local` e `nome` para aulas. As listas de horários e compromissos aceitam paginação.
