# CORRIGIR
Versão c815419919076f7e

## Impedimentos

- R01 · P1 · C1/C2 · Em aluno-financeiro.tsx, hoje() fixa America/Sao_Paulo e o histórico usa o fuso da máquina. Às 03h30 UTC de 1º de março ainda é fevereiro no Acre. Carregue o fuso da academia em GET /academias/{id}. Use-o para início, competência, comparação de vigência e hora das baixas. Não sobrescreva uma data já digitada ao recuperar foco. Teste a virada do mês em dois fusos. Mostre o vencimento real da mensalidade e, no histórico, motivo da baixa e identificação do responsável quando disponíveis.
- R02 · P1 · C1 · As colunas permitem clique descendente mas useListPlans recebe só o campo e sempre ordena em ordem crescente. Situação também anuncia ordenação e filtro sem efeito. Faça as duas direções funcionarem nas colunas ordenáveis, desabilite filtros sem efeito e volte à página zero ao filtrar duração. Teste ordem inversa e paginação.
- R03 · P1 · C2/C3 · Cada mensalidade renderizada dispara uma busca de todo o histórico de pagamentos, mesmo em listas grandes e fechadas. Uma assinatura de 12 meses implica pelo menos 12 requisições extra só para abrir o diálogo. Use histórico expansível carregado sob demanda ou valor equivalente. O botão Atualizar e o foco devem refletir pagamentos e invalidar o link de checkout quando a cobrança não está mais pendente. Hoje o link não guarda o id da mensalidade e continua disponível depois da baixa de outra sessão. Corrija também a invalidação de alunos em atualizar (chaves reais são ['alunos', conta, academia, papel, ...]) e compartilhe a atualização do cache de planos ativos de assinatura quando criar/arquivar/editar um plano.
- R04 · P2 · C4 · Separe as responsabilidades do componente de mais de 350 linhas que combina os cinco tipos de mutação, dados, histórico, links, formulário e apresentação em FinanceiroDoAluno. O acesso à API deve ficar em funções específicas tipadas, não em um repasse de caminho arbitrário a executarFinanceiro. Preserve o ponto de encontro com o aluno.

## Conferência

Quatro testes de lógica financeira passaram. Repeti ESLint, Prettier e TypeScript com sucesso. Li as telas, rotas de API, modelos de dados, regras de permissão, diferenças do Git e utilitários adicionados. Restrições de baixa e estorno conferem com o contrato. O teste de integração fica para depois da revisão das correções.
