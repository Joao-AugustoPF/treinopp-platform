# APROVADA
Versão 342448af074a6e43

## Conferência
- C1 · Examinei a alteração pelo conteúdo da base, pelos diffs Git e pela versão. As quatro abas mantêm navegação por teclado e rolagem, com separação de ícone e texto. O atalho leva à aba correta sem reaproveitar o filtro de equipamento.
- C2 · Comparei com a captura de desenvolvimento com zero alunos. A busca sem resultado usa um estado só, distingue nome não encontrado, conserva a seleção, não exibe paginação de zero alunos e preserva a retentativa. A lista vazia de um aluno específico é tratada depois da guarda de erro. A filtragem por treinador e a seleção para atribuição continuam presentes.
- Na raiz, `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/equipamentos.test.mjs` passou 15 testes. ESLint --max-warnings 0 e Prettier --check no caminho da tarefa passaram. Navegador e TSC ficam na integração.
