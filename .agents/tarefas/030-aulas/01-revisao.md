# CORRIGIR
Versão 2af23a9bd83e4a29

## Impedimentos

- R01 · P1 · C1 · Em AulaFiltersResult o botão Limpar está visível por meio de FiltersResult, mas não recebe onReset. handleRemoveAll não é usado. Filtrar por tipo ou status e pressionar Limpar deixa o filtro ativo. Ligue o botão à limpeza dos filtros e da pesquisa com retorno à primeira página. Em AulaTableToolbar os filtros estão numa linha sem largura definida dentro do Stack móvel alinhado a flex-end. Na tela estreita, dê largura aos controles e associe os rótulos aos selects de modo acessível. Testar redefinição.
- R02 · P1 · C1/C2 · Na seleção de treinadores e alunos, a API permite pesquisa por e-mail. O Autocomplete faz nova filtragem local apenas pelo nome e suprime o resultado de um e-mail válido. Ao limpar a entrada o estado de busca pode continuar com a consulta anterior. Use as opções filtradas pela API, limpe a busca ao limpar o campo e diferencie homônimos sem expor dados sensíveis. O contrato inclui treinadorId no filtro de aulas. Ofereça seleção de treinador na grade, enviando o parâmetro correto e incluindo-o no escopo da paginação. Teste montagem e limpeza da consulta.
- R03 · P2 · C1/C3 · A busca encontra referências ao store antigo, schema não usado, tabela de filtros duplicada e menu de ordenação desativado apenas nos próprios arquivos e no índice. Remova o código antigo sem consumidor mantendo somente os tipos ainda exigidos fora do escopo. Confirme o resultado com rg e tsc. No detalhe mostre a data em português como na tabela e preserve leitura de reservas no celular.

## Conferência
Repeti os cinco testes puros, formatação e lint. O TypeScript coincidiu com a remoção de arquivos de treinadores por 029 e será repetido. O protocolo de chave de reserva, os estados, as rotas e restrições de presença conferem com o servidor.
