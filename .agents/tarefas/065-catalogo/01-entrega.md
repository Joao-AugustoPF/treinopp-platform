# ENTREGA
Versão f6d886fe745eacf8

## Resultado
- C1 · Migração 032 adiciona tipo e imagem opcionais com restrições, preservando linhas e vínculos. POST e PUT validam os campos, PUT exige linha ativa e vínculo autorizado. Testes unitários em equipamentos_test.go e cenários em treinos.mjs.
- C2 · Listagem de equipamentos filtra e ordena com contagens agrupadas por academia. Catálogo combina filtros exatos e prioriza IDs válidos antes da paginação. Testes em filtros_test.go, treinos.mjs e exercicios.mjs.
- C3 · Cenários reais acrescentados para edição, conflito, acesso negado, filtros, ordem e contagem após arquivamento. Execução PostgreSQL fica com a coordenação.

## Verificações
- backend/ · gofmt -l cmd internal · sem arquivos.
- backend/ · go test -count=1 ./internal/catalogo ./internal/treinos ./internal/migracoes · aprovado.
- backend/ · node --test api/verificar.test.mjs api/contrato.test.mjs · 12 aprovados.
- backend/ · node --check qa/cenarios/treinos.mjs e node --check qa/cenarios/exercicios.mjs · aprovados.

## Devolução e limites
- PostgreSQL e integração aguardam a coordenação. Nenhum banco ou serviço foi iniciado.
