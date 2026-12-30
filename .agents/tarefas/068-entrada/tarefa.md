# 068 · Entrada e seleção de aluno em Treinos

Leia o [acordo comum](../../lotes/024-identidade/integracao.md). Escopo exclusivo de escrita em `src/features/treinos/treinos-lista.tsx`.

C1 · Na captura do lote anterior as abas tinham ícones colados ao texto e recuo extra. Aproximar da referência com intervalo de 8 a 10 px do ícone ao texto, primeira aba alinhada ao título, azul ativo com bom contraste nos dois modos e rolagem acessível em telas estreitas. Manter a abertura em Modelos, CTA único e o atalho “Explorar exercícios” no estado sem dados, com aparência de link azul e seta. 
C2 · Na aba de alunos vazia a captura mostrou duas mensagens que se contradizem, o alerta verde, paginação inútil e “Selecione um aluno”. Manter busca fácil de ver e um único estado vazio específico. Dar feedback claro ao buscar um nome que não existe. Preservar erro/retentativa, regras de papel e as funções de atribuição e seleção. Não mostrar paginação de zero registros e exibir qual aluno está sendo consultado após selecionar. Conferir também a listagem de treinos de aluno sem registros. Não mudar regras de negócio nem dados.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 068` e `node .agents/fluxo.mjs conferir 068` na raiz.
