# APROVADA
Versão cc46e24ce579ad71

## Conferência

- R01 resolvido com o fuso real da academia, apresentação de vencimento, motivo e autoria. R02 resolvido no comparador por direção antes do corte da página e nos controles da grade. R03 resolvido com histórico sob demanda e expiração do destino de checkout ao reconsultar uma mensalidade paga. Chaves de planos e alunos conferem com as dos respectivos consumidores. R04 resolvido com o diálogo, mutações tipadas, histórico e listas em componentes menores.
- Repeti node --experimental-transform-types --test qa/painel/financeiro.test.mjs. Oito casos passaram, incluindo datas no Acre e São Paulo, ordenação, cache da academia, saída para checkout e regras de dinheiro e estorno. Prettier --check, ESLint --max-warnings 0 e tsc --noEmit também passaram. Conferi o diff, as alterações na segunda rodada e o código dos módulos novos.
- Integração no navegador e no banco local a seguir. Nenhuma ativação de vendedor nem pagamento externo.
