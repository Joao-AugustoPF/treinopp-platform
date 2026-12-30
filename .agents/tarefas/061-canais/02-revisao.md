# CORRIGIR
Versão 6ecdef50b230a14e

## Impedimentos

- R03 · P2 · C3 · `src/features/canais/respostas-rapidas.tsx` linhas 78 e 95. A nova reconsulta após salvar e excluir acrescentou duas supressões `.catch(() => {})`, proibidas pelo AGENTS.md. Deixe o SWR indicar o erro pela interface existente, sem capturas vazias, ou informe na própria lista que a gravação aconteceu e que é necessário recarregar. Não reenvie automaticamente. Não dispare um segundo salvamento para corrigir falha do GET.

## Conferência

- R01 resolvido quanto ao bloqueio de campos, lista inicialmente ausente e preservação de conteúdo. R02 resolvido quanto à contagem Unicode, seleção validada e à ação única de QR. Li a versão nova e conferi os dois diffs Git. Cinco testes, `tsc --noEmit`, ESLint e Prettier passaram na raiz. Repita na versão final.
