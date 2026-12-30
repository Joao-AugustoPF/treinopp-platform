# CORRIGIR
Versão c6453d22d4a75905

## Impedimentos
- R03 · P2 · C2 · backend/qa/cenarios/arquivos.mjs linha 86. Com withDatabase, withServer, checkAccess e arquivos sobre PostgreSQL novo, POST de publicação recebeu 409 em vez de 201. O autor owner não tem nome social. A criação exige nome válido em internal/social/comunidade.go antes de testar a mídia. Configure o nome fictício no PATCH de perfil do owner já feito no cenário antes de publicar. Confirme também que os casos de atribuição reversa e remoção usam os códigos corretos.

## Verificações
R01 e R02 corrigidos no SQL de leitura e na separação das validações. Dupla referência, listagem e bloqueio para o perfil confirmados no início do ensaio. A execução do restante, inclusive a troca de papel, ficou pendente devido a R03. Migração 033 aplicou, reverteu e reaplicou. Em backend/ passaram gofmt, go test -count=1 ./internal/cadastro ./internal/arquivos e ./internal/migracoes, node --test api/verificar.test.mjs api/contrato.test.mjs, node api/gerar.mjs --check, node --check qa/cenarios/arquivos.mjs e npm --prefix clientes test.
