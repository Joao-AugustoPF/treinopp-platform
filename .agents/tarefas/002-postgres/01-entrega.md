# ENTREGA
Versão 91b3711a67bd5ca8

## Resultado

- C1 · `backend/compose.yaml` fixa PostgreSQL 17.10, verifica saúde e usa volume por projeto, sem porta publicada ou nome fixo de contêiner. O script `backend/db/testar.ps1` valida a configuração e cria um projeto exclusivo.
- C2 · `backend/db/migrations/001_fundacao.up.sql` cria as três tabelas, com chave composta, referências nomeadas e estado ativo por vínculo. Não inclui credenciais de usuários, papéis ou dados de exemplo.
- C3 · `backend/db/testes/001_fundacao.sql` verifica duplicata, referências inexistentes, restrições esperadas e independência de duas academias. Controles negativos com cada restrição removida fizeram o `psql` falhar com código 3.
- C4 · `backend/db/README.md` descreve a identificação do ambiente, aplicação, verificação, reversão, reaplicação e limpeza. O script confirma o projeto e a saúde antes de executar SQL.

## Verificações

- `backend/` · `docker compose version` · Compose v5.6.1.
- `backend/` · `docker compose -f compose.yaml -p $projeto config --quiet` e `docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto config --quiet` · ambos passaram no ensaio.
- `backend/` · `./db/testar.ps1` · passou com PostgreSQL real, projeto `treinopp-002-51f4662ceeaa4502b01085198d254183`, saúde `healthy`, esquema inicialmente vazio, aplicação, testes, reversão, ausência das tabelas, reaplicação e novos testes. O script executou `psql -X -v ON_ERROR_STOP=1` via `docker compose ... exec -T db` e removeu o projeto e o volume. Consultas por rótulo confirmaram ausência de recursos do projeto.
- `backend/` · controle negativo em projeto novo `treinopp-002-mutacao-30406b1d0e0e4c20bf942c22adfbf164` · após aplicar a migração, `ALTER TABLE vinculos DROP CONSTRAINT` foi executado separadamente para `vinculos_pk`, `vinculos_academia_fk` e `vinculos_usuario_fk`. Em cada caso, `Get-Content -Raw db/testes/001_fundacao.sql | docker compose -f compose.yaml -f db/compose.ensaio.yaml -p $projeto exec -T db psql -X -v ON_ERROR_STOP=1 -U treinopp_teste -d treinopp_teste` retornou 3 com o erro esperado. O projeto e o volume foram removidos.
- Raiz · `node .agents/fluxo.mjs conferir 002` · versão `91b3711a67bd5ca8` e apenas os caminhos atribuídos.

## Devolução e limites

- A primeira tentativa com a rede padrão falhou por esgotamento de sub-redes do Docker (`all predefined address pools have been fully subnetted`). O projeto criado nessa tentativa foi removido. O ensaio passou com o override local sem rede e acesso pelo socket. A inicialização com a rede padrão permanece sem validação neste ambiente. Nenhuma configuração global foi alterada.
- A conexão da API com o banco permanece para o lote posterior.
