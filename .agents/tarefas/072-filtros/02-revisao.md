# APROVADA
Versão 19653b695abed700

R01 resolvido com buscaConsulta vazia imediata para o transporte e grade. R02 resolvido com alinhamento por largura disponível, datas de 190 px em uma linha ampla e personalização local do seletor no tema. Revisei as alterações do seletor (incluindo a composição dos slots do MUI 9), drawer, locale, barra, lista e catálogo. Na raiz passaram 16/16 em node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs, inclusive limite de 31 dias e homônimos. ESLint --max-warnings 0 e Prettier --check passaram nos TSX e node scripts/icones.mjs --check confirmou 69 ícones. Restam os cenários integrados de largura, data parcial e limpeza da pesquisa com treinador.
