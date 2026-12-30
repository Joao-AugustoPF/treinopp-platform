# APROVADA
Versão 91b3711a67bd5ca8

## Conferência independente
- C1 e C4 · Docker Compose v5.6.1, `docker compose -p treinoppvalidar config --quiet` e `./db/testar.ps1` executados em `backend/`. Projeto de teste 9e0ac41ee248459eae0bb4c772f2a9d5 com PostgreSQL 17.10 saudável, esquema inicial vazio, aplicação, reversão, ausência das três tabelas, reaplicação e testes repetidos. Volume e contêiner removidos.
- C2 e C3 · Conferi chaves e restrições pelo nome. O SQL provoca duplicata e duas referências inválidas e exige erro específico. Desativar o primeiro vínculo mantém ativo o segundo. As inserções de teste terminam em rollback.
- Limite local · O Docker não tinha sub-redes automáticas disponíveis. O ensaio usou o socket direto do contêiner sem rede. A aplicação ainda não abre conexão nesta etapa.
