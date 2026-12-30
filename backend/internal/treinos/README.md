# Treinos e avaliações

As rotas usam o prefixo `/v1/academias/{id}` e exigem vínculo ativo. Os identificadores são locais à academia. Datas são instantes RFC3339 com fuso explícito.

## Modelos e treinos

| Rota | Acesso |
| --- | --- |
| `GET, POST /modelos-treino` | Admin e treinador listam ou criam modelos. |
| `GET, PUT, DELETE /modelos-treino/{modeloId}` | Admin e treinador consultam, editam ou arquivam. A consulta por ID preserva modelos arquivados. |
| `GET /equipamentos-treino` | Membros ativos consultam equipamentos não arquivados. |
| `POST /equipamentos-treino`, `DELETE /equipamentos-treino/{equipamentoId}` | Admin e treinador cadastram ou arquivam equipamentos. |
| `POST /treinos` | Admin ou treinador responsável pelo aluno atribui uma cópia de um modelo a um aluno ativo. |
| `GET /alunos/{alunoId}/treinos`, `GET /treinos/{treinoId}` | Titular, admin ou treinador vinculado ao aluno. |
| `PUT /treinos/{treinoId}` | Admin ou treinador vinculado ao aluno edita a prescrição. Exercícios com séries registradas não podem ser removidos nem ter a quantidade de séries reduzida abaixo da realizada. |
| `POST /treinos/{treinoId}/series`, `POST /treinos/{treinoId}/conclusao` | Titular, admin ou treinador vinculado ao aluno. A conclusão exige todas as séries prescritas. |

Modelos e edições recebem `{nome,tipo?,frequenciaSemanal?,orientacoes?,exercicios:[{exercicioId,series,repeticoes,pesoGramas,descansoSegundos?,orientacoes?,equipamentoId?}]}`. O catálogo de exercícios fornece a referência local de MoveKit ou de exercício próprio. Equipamentos são cadastrados na academia e vinculados à prescrição. Exercícios e equipamentos arquivados não podem ser usados em novas prescrições. Ao editar um treino de aluno, a cópia existente pode manter a referência arquivada e sua ficha original. Uma referência removida não pode ser reinserida após o arquivamento. O vínculo de equipamento arquivado vale apenas para o exercício que já o utilizava.

A atribuição recebe `{alunoId,modeloId}`. A cópia guarda nome, descrição e ficha MoveKit do exercício no momento da atribuição. Alterações posteriores no modelo ou catálogo não afetam o treino. Uma edição do treino preserva as séries registradas. Treinos concluídos não são editáveis. O registro de série recebe `{exercicioId,serie,repeticoes,pesoGramas}` e o servidor define `realizadaEm`. Séries repetidas geram 409.

O detalhe devolve `id,nome,alunoId,modeloId,tipo,frequenciaSemanal,orientacoes,criadoEm,atualizadoEm,concluidoEm,status,exercicios,seriesRealizadas`. Os exercícios incluem nome, descrição, ficha MoveKit quando disponível e os campos da prescrição. O status é `pendente`, `em_andamento` ou `concluido`. `concluidoEm` é nulo enquanto não concluído.

## Avaliações

| Rota | Acesso |
| --- | --- |
| `POST /avaliacoes` | Sem `alunoId`, o titular escolhe um horário livre da disponibilidade. Com `alunoId` e `local`, admin, recepção ou o próprio treinador agendam para o aluno. |
| `GET /alunos/{alunoId}/avaliacoes` | Titular, admin, recepção ou treinador vinculado ao aluno. Inclui canceladas. |
| `PUT /avaliacoes/{avaliacaoId}` | Titular ou equipe autorizada reagenda com `{inicio,fim}`. O treinador permanece o mesmo. |
| `DELETE /avaliacoes/{avaliacaoId}` | Titular ou equipe autorizada cancela e libera a faixa. |

O agendamento recebe `{treinadorId,inicio,fim}` e os campos de equipe acima. O titular escolhe horários da grade semanal. Ao reagendar, a equipe também recebe o local do horário de destino. Fora da grade, a equipe mantém o local anterior. A consulta do histórico permite filtrar por `treinadorId` antes da paginação. A resposta da lista contém `id,treinadorId,inicio,fim,local,canceladaEm?`. As listas aceitam `page` e `pageSize` e devolvem `{items,total}`.

O limite `maxReservas` conta avaliações futuras não canceladas de forma independente das reservas de aulas. Zero indica ausência de limite. O bloqueio do aluno serializa essa contagem. O bloqueio do treinador e a exclusão de faixas protegem contra conflitos entre aulas e avaliações. O reagendamento altera a reserva existente em uma transação e preserva o horário anterior em caso de conflito.
