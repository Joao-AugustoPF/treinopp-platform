# APROVADA
Versão 9c75e94308726fc0

## Conferência
R01 e R02 resolvidos. Revi o agrupamento dos controles compartilhados, as linhas responsivas, os estados vazios, o filtro, os painéis e as ações de revisão e cancelamento. Os cálculos continuam vindo dos mesmos campos da API e o fluxo de confirmação foi mantido.

Na raiz, node --experimental-transform-types --test qa/painel/caixa.test.mjs qa/painel/financeiro.test.mjs passou 17/17, junto de ESLint --max-warnings 0, Prettier --check, git diff --check e node scripts/icones.mjs --check. Ensaios de ações simuladas, abas, dimensões e teclado ficam para a integração.
