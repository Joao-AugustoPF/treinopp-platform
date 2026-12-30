# INTEGRADA
Versão 010/01/dfe5c25cdf87e4fb 011/01/b092406c7a1607b3 012/02/8541a859bf7e52f9

- `node ci/verificar.mjs rapido` e `node ci/verificar.mjs postgres` passaram em `backend/`. Conferi instalações limpas, formato, módulos, vet, testes, build, tipos gerados e os testes de contrato, configuração e agentes. O ensaio repetiu a criação e reversão de sete migrações e os testes HTTP nas 35 operações privadas. A auditoria do pacote de CI passou após R01. Workflow conferido localmente, sem envio ao GitHub.
- A cópia isolada da especificação com alteração no tipo de capacidade foi recusada sem alteração das declarações. As 36 operações e os 29 caminhos constam na árvore TypeScript.
- Em outro projeto Docker descartável, banco vazio e três processos da CLI em concorrência, as sete versões foram aplicadas uma única vez. Criei uma academia pela API compilada, reapliquei o comando e conferi o vínculo com `GET /v1/me`. Uma migração com DDL seguido de erro não deixou tabela nem versão extra. O checksum alterado impediu nova execução. Os recursos dos ensaios foram removidos.
- Git confirmou código do painel preservado e `yarn tsc --noEmit` passou. A versão conjunta não mudou. A comparação visual preliminar foi feita em cópia de e8a66f3 com identidade e dados de teste. O app foi obtido em checkout próprio, sem mudança de código.
