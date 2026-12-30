# Equipe e reservas da sessão

Todas as rotas exigem token de acesso válido. A API consulta o vínculo ativo e os papéis na academia solicitada.

## Convites

- `POST /v1/academias/{id}/equipe/convites` exige admin. Recebe `{"papel":"recepcao"}` ou `{"papel":"treinador","treinadorId":123}`. O treinador deve existir na academia e ainda não ter usuário. Retorna 201 com `{"token":"..."}` e `Cache-Control: no-store`.
- `POST /v1/equipe/aceitar` recebe somente `{"token":"..."}` e retorna 204. O papel vem do convite. O token expira em 24 horas e pode ser usado uma vez. O emissor precisa continuar admin ativo. O aceite preserva outros papéis e rejeita vínculo revogado ou treinador já associado.
- A emissão de outro convite para o mesmo treinador revoga o anterior. O banco guarda apenas o SHA-256 do token. Emissões e aceites bloqueiam a linha da academia com `FOR NO KEY UPDATE` para ordenar operações concorrentes, inclusive quando o próprio emissor aceita um convite.
- JSON ou identificador inválido retorna 400. Falta de autenticação retorna 401, acesso negado retorna 403, recurso desconhecido retorna 404 e convite vencido, usado, revogado ou associação conflitante retorna 409. Falhas internas retornam 500 sem detalhes do banco.

## Consultas

- `GET /v1/academias/{id}/equipe` exige admin. Retorna `{items:[{usuarioId,nome?,papeis,treinadorId?}],total}` para vínculos ativos com papel admin, recepcao ou treinador. Quando disponível inclui o nome do perfil nesta academia ou do treinador ativo. Inclui os demais papéis do mesmo usuário. A revogação de vínculo continua em `DELETE /v1/academias/{id}/vinculos/{usuarioId}`.
- `GET /v1/academias/{id}/minhas-reservas` exige papel aluno e vínculo ativo. Retorna somente reservas do aluno autenticado, em `{items:[{id,aulaId,nome,inicio,fim,local,cancelada,presenca}],total}`. Por padrão inclui canceladas e ordena por início e ID decrescentes. `inicio` em RFC3339 restringe a data inicial inclusiva e muda para ordem crescente de início e ID. Com `cancelada=false` ou `true` filtra antes de contar e paginar. O cancelamento da aula também marca a reserva como cancelada nesta consulta, mesmo quando a presença está preservada. Datas são retornadas em UTC.
- Ambas as consultas usam `page` a partir de zero e `pageSize` entre 1 e 100, com padrão 10. O total e a página vêm do mesmo instantâneo do banco.
