# CORRIGIR
Versão 39b9d0a79938abd7

## Impedimentos
- R01 · P1 · C2 · src/sections/overview/app/view/overview-app-view.tsx 219–245. O hook já retorna Page<T>. Passar PaginaAcompanhamento como T gerou três TS2339 em id/nome. Use o tipo do item. A troca textual de pageSize=1 também quebra com pageSize=10. Passe pageSize 3 como opção tipada à consulta de inativos com padrão 1 para os demais consumidores, teste a URL. Mantenha a quantidade TOTAL de alunos sem atividade que já havia no painel e uma indicação real da última atividade em cada item (trate nunca e singular). Não mantenha config de inactive sem uso.
- R02 · P2 · C1/C2 · A grade de atalhos de duas colunas com área útil inferior a 230px no celular e md não comporta Treinadores e Atendimento com ícone e espaço. Adapte com container queries ou quebra apropriada e teste entre 320 e 1280. Use ícone de conversa de verdade. Mostrar data no fuso da academia somente quando carregado. Avalie o espaço vazio à direita do último indicador com três no celular. A saudação deve ter fallback de nome legível, sem exibir o e-mail inteiro se for a única informação.
## Conferência
Repeti na raiz testes de dashboard, navegação, caixa e resumo-inicio (22/22), ESLint e Prettier do escopo e npm run icones:check (72). tsc --noEmit --pretty false encontrou os TS2339 acima e falha separada em 090. Após correção repetirei typecheck e navegador na integração.
