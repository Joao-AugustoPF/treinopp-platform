# 084-aluno · Ficha individual, histórico e financeiro do aluno

- C1 · Organize a ficha individual incluindo capa, abas, dados, ações, convite e histórico de criação e atualização do cadastro. Evite coluna estreita com o resto vazio. Dê títulos claros às datas CreatedAt e UpdatedAt, boa leitura de endereço, status e ausência de valores. Não repita dados ou altere a política de acesso.
- C2 · Reorganize o financeiro do aluno e diálogos para plano, mensalidades, pagamentos e recorrência. Priorize informações, identificação do período, estado e ações por item. Mantenha as opções permitidas, dados, centavos, datas, ordenação, paginação, cálculos e confirmações exatamente como estão. Preserve seletores de produto.mjs e consumidores compartilhados de caixa e planos.
- C3 · Trate estados vazios e falhas, teclado e composição em telas estreitas e largas, textos longos, sem rolagem horizontal da página. Não altere cadastros e listagens já aprovados.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/alunos.test.mjs qa/painel/financeiro.test.mjs qa/painel/caixa.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
