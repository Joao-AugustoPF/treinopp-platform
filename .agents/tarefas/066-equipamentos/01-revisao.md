# CORRIGIR
Versão e5d895f4f09e7463

## Impedimentos
- R01 · P1 · C1 e C2 · Equipamentos e FormularioEquipamento em equipamentos/index.tsx. Com sete aparelhos, página 2 contém um. Após arquivá-lo ficam seis, a página continua 2 e o paginador some por total <= tamanho. O usuário perde o acesso à página com os demais registros. Voltar a uma página válida ao remover ou editar um registro que sai dos filtros. Testar o limite.
- R02 · P2 · C1 e C2 · O rótulo acessível da paginação contém U+FFFD em vez de “Páginas”. Em Relacionados faltam os destaques compartilhados. Com Halter os resultados alfabéticos da gaveta diferem dos três primeiros da grade aprovada e mostram a foto do aparelho repetida. Usar a mesma ordem para os três primeiros itens, corrigir o texto e garantir que os filtros não aceitem busca além dos 160 caracteres da API. Garantir que o total e a ação possam ser lidos também no celular.
- R03 · P2 · C3 · TreinosAluno. “Selecionar aluno” é exibido com busca já aberta, o primeiro clique oculta a busca. Exibir uma ação coerente com o estado, sem botão para fechar rotulado como selecionar.

## Conferência
Na raiz, `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/equipamentos.test.mjs` aprovou 15 casos. ESLint, Prettier e TSC em cache próprio passaram. Conferi os dois diffs, li arquivos e conferi os 28 tipos sem ausências na categorização. Preservar as melhorias dos estados vazios e a passagem de equipamentoInicial para o catálogo.
