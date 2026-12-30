# CORRIGIR
Versão 59930369b3df5236

## Impedimentos
- R01 · P2 · C1 e C3 · Em `api/openapi.yaml`, `paths./healthz.get.responses.405` anuncia que a operação GET pode recusar o próprio GET. Em `verificar.mjs` a conferência de POST procura `405` nas respostas de GET. Um cliente gerado lê a operação errada. Documente a recusa de outros métodos na descrição do caminho, mantendo apenas GET como operação. Confira 405 e o token GET em Allow sem depender de uma resposta impossível de GET. Cubra a recusa do verificador para status diferente e Allow ausente ou errado.
- R02 · P2 · C3 · O validador de schema artesanal em `validarSchema` rejeita a própria inclusão de `description` ou `examples` num schema válido. Evite reimplementar JSON Schema. Use um validador 2020-12 mantido, versionado somente em `backend/api` com lockfile reproduzível e execução documentada. Preserve a leitura do schema real, a rejeição de chaves extras e o limite de cinco segundos. Formate os arquivos alterados. Não altere o painel.

## Conferência
- Node 22.14.0, `node --test api/verificar.test.mjs` passou nos três cenários iniciais. `npx --yes @redocly/cli@1.34.5 lint api/openapi.yaml` passou com aviso sobre licença. Não escolher uma licença pelo usuário.
- Padrão de erros, servidor temporário e limite de loopback adequados. Não houve mudança em arquivos do painel.
