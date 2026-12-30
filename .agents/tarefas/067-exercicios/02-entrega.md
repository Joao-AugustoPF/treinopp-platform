# ENTREGA
Versão 441bc054e1d427a0

## Resultado
- R01 · A decisão de adicionar usa acoesExercicio para o papel e os IDs usados no cartão e na ficha. O callback também verifica a decisão. Testes de permissões e duplicação passaram.
- R02 · Removidos os auxiliares e o teste da ficha inline. O ensaio abre pelo nome exato, verifica uma gaveta com o título esperado e confirma seu fechamento.
- R03 · Cabeçalho e linhas usam colunas e recuos iguais. Filtros ativos ocultam a seta e mantêm a remoção em azul. A ação da ficha usa o botão principal e nomes longos podem quebrar linha.

## Verificações
- raiz · node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs · 11 passaram.
- raiz · node --check backend/qa/navegador/painel.cjs · passou.
- raiz · ESLint --max-warnings 0 nos arquivos src atribuídos · passou.
- raiz · Prettier --check no escopo alterado · passou.
- raiz · node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/067.tsbuildinfo · passou.
- raiz · git status --short no escopo · caminhos atribuídos.

## Devolução e limites
- O ensaio real de navegador continua sob responsabilidade da coordenação conforme o acordo.
