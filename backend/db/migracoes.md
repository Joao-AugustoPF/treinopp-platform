# Migrações PostgreSQL

Execute em `backend/`. Configure `DATABASE_URL` explicitamente na sessão com a URL do PostgreSQL de destino. Use o gerenciador de segredos do ambiente e evite gravar a URL no histórico ou no repositório.

## Banco local novo

Crie um banco PostgreSQL vazio e exclusivo para o ambiente. O usuário da conexão precisa de acesso ao banco e de permissão de criação no esquema `public`. A migração 007 instala `btree_gist`. No PostgreSQL 17, a extensão é confiável e pode ser instalada por um usuário com privilégio `CREATE` no banco. Confirme que os arquivos da extensão estão disponíveis no servidor. O proprietário pode conceder `CREATE` no banco e `USAGE, CREATE` no esquema `public` ao usuário de migração.

Com a conexão configurada, consulte e aplique as versões.

```powershell
go run ./cmd/migrate status
go run ./cmd/migrate up
go run ./cmd/migrate status
```

`status` mostra cada versão como pendente, aplicada ou divergente. A aplicação usa os arquivos `db/migrations/*.up.sql` em ordem numérica contínua. Arquivos `.down.sql` não são executados. O histórico em `public.migracoes_aplicadas` guarda nome, versão, SHA-256 e horário. O checksum normaliza finais de linha CRLF para LF. Os comandos falham se o histórico divergir ou se o banco já contiver objetos sem histórico reconhecido.

Cada arquivo deve ter um `BEGIN;` inicial e um `COMMIT;` final. O executor usa esses limites para executar o SQL e registrar a versão na mesma transação. Comandos internos de controle de transação são recusados. O bloqueio consultivo do PostgreSQL serializa os executores. Uma segunda execução íntegra não repete o SQL.

## Recuperação

Se uma instrução falhar, a transação da versão é revertida e as versões anteriores confirmadas permanecem aplicadas. Se a conexão cair durante a confirmação, consulte `status` para saber se o commit ocorreu. Identifique o SQLSTATE informado e corrija a causa, como permissão ou disponibilidade da extensão. Execute `up` novamente após resolver a falha.

Se houver divergência, recupere o arquivo originalmente aplicado a partir do histórico do projeto. Faça mudanças posteriores em uma nova versão. Não altere o checksum no banco para contornar a verificação. Se o esquema existir sem histórico reconhecido, investigue sua origem e restaure um backup consistente ou use um banco novo. O executor não adota esquemas parciais nem executa reversão destrutiva.

## Ensaio descartável

Com Docker local, Go e Node disponíveis, execute em `backend/`.

```powershell
node internal/migracoes/ensaio.mjs
```

O roteiro cria um contêiner PostgreSQL exclusivo com porta de loopback e credenciais aleatórias. O teste confirma a propriedade do banco antes de escrever. Ele verifica banco preexistente, instalação vazia, dois processos concorrentes, reexecução, checksum alterado e falha transacional em cópia temporária. O roteiro remove apenas o contêiner e os volumes anônimos associados após conferir o rótulo de propriedade.
