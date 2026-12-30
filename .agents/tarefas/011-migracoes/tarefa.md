# 011 · Aplicar migrações no banco novo

Leia o [acordo comum](../../lotes/004-preparacao-clientes/integracao.md). Escopo exclusivo de escrita em `backend/cmd/migrate/`, `backend/internal/migracoes/`, `backend/db/migracoes.md`.

- C1 · Ler os SQL numerados de `db/migrations/` em ordem. O comando de estado deve distinguir pendentes, aplicadas e divergentes com uma tabela de controle e checksum. Recusar banco preexistente sem histórico reconhecido e arquivos divergentes. Não inferir que um esquema parcial está completo.
- C2 · Registrar versão e alteração de esquema atomicamente, respeitando as transações explícitas já existentes em cada SQL. Impedir competição entre dois processos de atualização com bloqueio no PostgreSQL. Reexecução íntegra não deve repetir DDL. Proibir reversão destrutiva automática.
- C3 · Sem conexão configurada, comando desconhecido ou erro, sair com falha legível, sem mostrar senha, token ou URL privada. Documentar procedimento local com banco novo, permissão para `btree_gist` e recuperação de falha.
- C4 · Executar formatação, vet e testes nos dois pacotes. Fornecer teste reprodutível com PostgreSQL descartável de instalação vazia, segunda execução, concorrência, alteração do checksum e erro de uma migração em cópia temporária. Não mudar SQL real.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 011`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
