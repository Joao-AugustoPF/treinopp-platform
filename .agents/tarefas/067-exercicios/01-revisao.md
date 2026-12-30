# CORRIGIR
Versão 89b25b096ebb3134

## Impedimentos
- R01 · P1 · C2/C3 · `catalogo.tsx` e `biblioteca/lista.tsx`. A apresentação real usa apenas o booleano selecionar para oferecer Adicionar e permitir o callback no cartão e no painel. `acoesExercicio` nega essa ação para papéis sem permissão, mas a busca em src só mostra sua definição. A suíte passa até quando o papel não é verificado no fluxo real. Centralizar e usar a mesma decisão testada em ambos, para papéis e usados, mantendo a seleção sem edição e a proteção contra duplicados.
- R02 · P2 · C3 · Os helpers alternarFicha e estadoFicha e seu teste cobrem o painel inline removido. Remover esse código sem consumidores, substituir a cobertura por verificação observável de que se abre a ficha específica e somente uma vez e fecha de fato no ensaio de navegador, mantendo as outras verificações da suíte e os testes de permissões. Em painel.cjs, clicar no botão com o nome exato do supino e conferir o nome dentro da gaveta.
- R03 · P2 · C1 · Em lista.tsx cabeçalho com última coluna auto vazia e linhas com auto ocupada pela ação têm larguras distintas, além dos recuos diferentes. Usar mesma grade e recuo. Em catalogo.tsx a remoção do filtro está posicionada sobre o ícone de abrir do Select. Quando ativo, ocultar o ícone coberto e garantir contraste da remoção. Em ficha.tsx aplicar o azul compartilhado do botão principal à ação de rodapé e permitir quebra de nomes longos.

## Conferência
Na raiz, conferi arquivos, diffs e consumidores. `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs` passou 12 casos. `node --check backend/qa/navegador/painel.cjs`, ESLint, Prettier e TSC com cache próprio passaram. Mantidos os requisitos de teste no Chromium.
