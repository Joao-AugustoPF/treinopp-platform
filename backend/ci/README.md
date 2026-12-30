# Verificações da API

Na pasta `backend/`, execute `node ci/verificar.mjs rapido` para instalar os
pacotes do backend e executar as verificações estáticas, testes Go, contrato,
tipos e controle dos agentes. Execute `node ci/verificar.mjs postgres` para
instalar o pacote do contrato e rodar o ensaio HTTP com PostgreSQL.

Use Node.js 22.14.0, npm, Go 1.27.5 e Git. O ensaio exige Docker local com
Compose v2 em execução e acesso à imagem PostgreSQL definida em
`compose.yaml`. Não configure um banco existente. O ensaio cria um projeto
temporário com senha própria e remove seus contêineres, rede e volumes ao
finalizar. Se houver interrupção abrupta, identifique o projeto
`treinopp-qa-<uuid>` impresso no início e confira seus recursos antes de
removê-los com Docker Compose usando o nome exato do projeto.

O roteiro para no primeiro comando que falhar. Corrija o erro exibido e
repita o modo correspondente. Uma saída do gofmt indica arquivos a formatar.
Os testes em `ci/configuracao.test.mjs` validam a estrutura do workflow e a
interrupção por falha em uma pasta temporária. A execução no GitHub depende
de um evento de pull request ou acionamento manual. A validação local não
comprova a execução no executor remoto.
