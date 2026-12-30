# 001 · Fundação da API

## Acordo comum antes de trabalhar

A API e o banco começam do zero. O painel em Next.js e MUI, o aplicativo, as funções antigas e os recursos externos permanecem intactos. Cada Luna escreve somente no seu [escopo](plano.json) e no seu arquivo de entrega. Os três podem começar juntos.

| Responsável | Entrega independente | Interface combinada |
| --- | --- | --- |
| Luna 1 · [001](../../tarefas/001-saude-api/tarefa.md) | Módulo Go, servidor e testes | `127.0.0.1:8080` por padrão. `GET /healthz` público retorna 200 e o objeto JSON `{"status":"ok"}`. `POST /healthz` retorna 405 com GET em `Allow`. Caminho desconhecido retorna 404. |
| Luna 2 · [002](../../tarefas/002-postgres/tarefa.md) | PostgreSQL local, primeira migração e testes SQL | Compose com serviço `db`. Ambiente descartável sem porta pública, volume externo, dados antigos ou credenciais de produção. A API ainda não conecta ao banco. |
| Luna 3 · [003](../../tarefas/003-openapi/tarefa.md) | OpenAPI, validação do contrato e verificação HTTP | O contrato descreve o comportamento acima. Verificação executável com URL local configurável e erros claros. Não iniciar nem alterar o servidor Go. |

A verificação de vida fica fora de `/v1`. Futuras operações do domínio usarão `/v1`. A convenção de erros JSON de negócio é documentada para uso futuro. Ela não exige que os erros 404 e 405 do roteador tenham o mesmo corpo. Este lote termina com três peças compatíveis. A conexão da API ao banco e a autenticação ficam para o lote seguinte.

## Integração exclusiva do Codex

Espere as três aprovações. Congele edições e rode `node .agents/fluxo.mjs integrar`. Guarde a linha de versão e o caminho do próximo parecer. Execute e registre os passos.

1. **Escopo** · Verifique `git status --short -uall`, os três `conferir ID`, diffs e arquivos novos. Compare com a base local. Confira especialmente `src/`, `public/`, `functions/`, `package.json`, `yarn.lock` e a configuração do painel. Nenhum deles deve mudar neste lote. Repita `yarn tsc --noEmit` na raiz com o ambiente do painel e compare com a linha de base. O `tsconfig.json` também inclui arquivos TypeScript novos em subpastas.
2. **Servidor** · Em `backend/`, rode `gofmt -l .`, `go vet ./...`, `go test -count=1 ./...` e `go build ./...`. Inicie a API sem variáveis do Appwrite e sem banco. Verifique a porta indicada e chame `GET /healthz`.
3. **Contrato real** · Siga `backend/api/README.md` para validar o OpenAPI e executar o teste do contrato contra esse processo. Confira JSON, status, cabeçalhos, método inválido e rota desconhecida. Confirme que o mesmo teste falha com uma resposta incompatível em um servidor local de teste.
4. **Dados** · Em um projeto Compose novo e exclusivo deste ensaio, siga `backend/db/README.md`. Parta de banco vazio, aplique e reverta a migração e reaplique. Rode os testes SQL das duas academias. Verifique que a resposta de saúde continua estável. Encerre só os serviços e recursos descartáveis deste ensaio.
5. **Encerramento** · Interrompa a API, confira a liberação da porta, rode `node .agents/fluxo.mjs integrar` de novo e compare a versão. Registre resultado, comandos, evidências e riscos no novo `NN-integracao.md` pelo [modelo de revisão](../../codex.md). Uma etapa obrigatória indisponível mantém a integração pendente.

Em divergências de HTTP, associe o caso à 001, à 003 ou às duas conforme o acordo acima. Problemas de integridade ou instalação do banco pertencem à 002. Só reabra quem precisa alterar algo. Não edite o painel para resolver uma falha de integração.
