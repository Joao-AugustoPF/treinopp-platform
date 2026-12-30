# PostgreSQL local descartável

O [Compose](../compose.yaml) usa PostgreSQL 17.10 e um volume gerenciado por projeto. O serviço não publica portas. As credenciais declaradas são exclusivas de teste local e não devem ser usadas em outros ambientes.

## Ensaio da fundação

Este roteiro cobre apenas a migração 001. Para verificar todas as migrações e os módulos da API, execute o [ensaio completo](../README.md#ensaio-completo). A configuração do ensaio HTTP expõe uma porta temporária somente no loopback e gera uma senha exclusiva.

Com Docker Desktop e PowerShell disponíveis, execute em `backend/`.

```powershell
./db/testar.ps1
```

O script cria um nome de projeto aleatório, verifica que não há contêineres, volumes ou redes com esse nome e confirma que o endpoint Docker é local. Depois cria o banco, confere a saúde e o rótulo de propriedade do contêiner. Os comandos exibem o projeto usado. O script verifica o esquema vazio, aplica a migração, testa as restrições e a independência dos vínculos, reverte, verifica a ausência das tabelas, reaplica e repete os testes. Ao terminar, inclusive em caso de erro, remove somente os recursos desse projeto.

O ensaio usa também [uma configuração](compose.ensaio.yaml) sem rede e acessa o PostgreSQL pelo socket local via `exec`. Isso permite testar quando o Docker informa `all predefined address pools have been fully subnetted`. Execute `./db/testar.ps1` em `backend/` para reproduzir o ensaio sem alterar a configuração global do Docker. A configuração normal mantém a rede do projeto para futuros serviços.

Os testes usam uma transação revertida e dados fictícios. `psql -X -v ON_ERROR_STOP=1` encerra com erro quando uma instrução falha. Os testes também falham se uma operação proibida for aceita ou se a restrição acionada for diferente da esperada.

## Aplicação e reversão manual

Use uma sessão em `backend/` e um projeto novo e exclusivo. Gere o identificador com `$projeto = 'treinopp-local-' + [guid]::NewGuid().ToString('N')`. Confirme que o Docker aponta para a máquina local com `docker context inspect --format '{{.Endpoints.docker.Host}}'` e que `DOCKER_HOST`, se definido, também aponta para ela. Antes de criar o banco, confira que os três comandos abaixo não retornam recursos.

```powershell
$filtro = "label=com.docker.compose.project=$projeto"
docker ps -aq --filter $filtro
docker volume ls -q --filter $filtro
docker network ls -q --filter $filtro
```

Se houver recursos, gere outro identificador. Crie e verifique o banco com `docker compose -f compose.yaml -p $projeto up -d --wait --wait-timeout 90 db` e `docker compose -f compose.yaml -p $projeto ps`. Use o mesmo projeto em todas as operações. Os comandos a seguir aplicam e verificam a migração, revertem e reaplicam em ordem.

```powershell
Get-Content -Raw db/testes/esquema_ausente.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
Get-Content -Raw db/migrations/001_fundacao.up.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
Get-Content -Raw db/testes/001_fundacao.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
Get-Content -Raw db/migrations/001_fundacao.down.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
Get-Content -Raw db/testes/esquema_ausente.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
Get-Content -Raw db/migrations/001_fundacao.up.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
Get-Content -Raw db/testes/001_fundacao.sql | docker compose -f compose.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste
```

Confira `$LASTEXITCODE` após cada comando e interrompa se for diferente de zero. Após confirmar que o projeto é o identificador exclusivo gerado nesta sessão, encerre com `docker compose -f compose.yaml -p $projeto down --volumes`. A migração de reversão e a remoção do volume apagam os dados desse ensaio.

Para executar manualmente sem rede, substitua `docker compose -f compose.yaml` por `docker compose -f compose.yaml -f db/compose.ensaio.yaml` em todos os comandos do projeto, inclusive na criação, consulta e remoção.
