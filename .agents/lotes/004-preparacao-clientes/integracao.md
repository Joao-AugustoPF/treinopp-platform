# 004 · Preparar os clientes

## Acordo

A [API em Go](../../../backend/README.md) e os testes das [operações](../003-operacao/02-integracao.md) já existem. Esta rodada prepara uma instalação reproduzível, os tipos dos consumidores e a execução contínua das verificações. Não alterar o contrato, as sete migrações, a API em execução, o painel ou o repositório do app. Nenhum acesso ao Appwrite ou a um banco existente.

- A 010 lê `backend/api/openapi.yaml`. É a única responsável pelo pacote `backend/clientes/`, incluindo arquivos de dependências. Deve oferecer `npm --prefix clientes ci --ignore-scripts` e `npm --prefix clientes test` a partir de `backend/`.
- A 011 usa `go.mod` existente, `database/sql` e o driver pgx já disponível. Expõe `go run ./cmd/migrate status` e `go run ./cmd/migrate up` a partir de `backend/`. A entrada é `DATABASE_URL` explícita. Testes de banco usam PostgreSQL temporário separado com guarda de propriedade, sem ler credenciais da máquina.
- A 012 é a única responsável pela definição de CI e pelo roteiro compartilhado. Deve testar separadamente as verificações que já existem e incluir os dois comandos npm da 010 no trabalho de CI. O Codex testa as dependências conjuntas depois da revisão. Não fazer commit, push nem disparar execução remota.

## Integração do Codex

Após aprovação individual, repetir os testes a partir de instalações limpas dos dois pacotes npm em `backend/`, os testes Go e o [ensaio completo](../../../backend/qa/testar.mjs). Conferir geração sem mudanças, detecção de contrato alterado em cópia temporária e tipagem das chamadas da agenda. Em PostgreSQL local vazio, aplicar as migrações duas vezes, também em concorrência. A API deve responder no mesmo esquema sem perdas. Verificar o estado das migrações, inclusive falha parcial, e isolamento de outro projeto. Executar o roteiro local da 012, conferir o YAML e as permissões. Registrar separadamente o que exige o executor remoto. Comparar o frontend com a base e rodar `yarn tsc --noEmit` na raiz.
