# ENTREGA
Versão a106647fb2a5fbe3

## Resultado
- C1 · GET/PATCH de perfil próprio, preferências parciais, remoção de foto e contato do aluno vinculado em perfil.go. Os consumidores consultados incluem serviços de perfil e telas de edição do Expo. O login continua no Keycloak.
- C2 · Feed paginado, autoria pelo token, texto ou mídia, edição em cinco minutos, exclusão, curtidas e seguimentos idempotentes, treinadores visíveis e flag notificar persistida em comunidade.go. A consulta do feed reúne autoria e contagens sem buscas por item.
- C3 · Métricas e avaliações físicas com tipos e unidades definidos, datas com fuso e histórico paginado em progresso.go. Acesso restrito ao aluno titular e ao treinador ativo atribuído ao aluno. A migração 014 contém as tabelas e restrições.
- C4 · qa/cenarios/social.mjs cobre duas academias, titular, outro aluno, treinador responsável e não responsável, privacidade, escrita negada e repetição de ações. O contrato social.json documenta limites, preferências, unidades e formatos.

## Verificações
- backend/ · `gofmt -l internal/social` · sem arquivos pendentes.
- backend/ · `go vet ./internal/social` · sucesso.
- backend/ · `go test -count=1 ./internal/social` · sucesso.
- backend/ · `node --check qa/cenarios/social.mjs` · sucesso.
- backend/ · leitura JSON de api/partes/social.json e compilação dos schemas sociais no contrato composto em memória com Ajv · sucesso.
- raiz · `node .agents/fluxo.mjs conferir 020` · versão acima, com os arquivos do escopo listados.

## Devolução e limites
- A composição do servidor, a geração do contrato e os ensaios HTTP/PostgreSQL do conjunto ficam com o Codex conforme o acordo. Não executei Docker nem serviços locais.
- Mídia e foto guardam somente IDs locais. Os testes usam IDs de ensaio enquanto o armazenamento privado e as verificações de propriedade aguardam a integração. O coordenador deverá criar os vínculos e adaptar as fixtures quando essa verificação entrar.
- A flag notificar fica disponível na publicação para a futura fila de notificações. Não há envio externo neste lote.
