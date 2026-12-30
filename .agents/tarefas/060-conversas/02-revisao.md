# CORRIGIR
Versão 1eaf86ef95172fb8

## Impedimento

- R01 · P1 · C1 e C2 · Parcialmente resolvido. O detalhe e a transferência são ocultados e a edição é limpa quando o acesso some. A nova lista `idsRevogados` de `atendimento-view.tsx` só cresce. Teste o caso em que o treinador devolve a conversa à fila e a recebe de novo na mesma página. Mesmo com uma nova listagem autorizada contendo a conversa, o filtro a oculta para sempre e `editar` ignora o ID. Faça a ocultação da lista expirar com uma nova confirmação do servidor para esse ID. Não libere pela lista antiga em cache, nem restaure texto de uma requisição antiga. Verifique a renderização do vazio e cubra a reatribuição com teste. Trate também revogação identificada por uma ação que torne necessário revalidar o detalhe.

## Conferência

R02 e R03 resolvidos. Revisei os sete arquivos, comparei os diffs e avaliei a paginação, o foco e a preservação do rascunho. Na raiz, `node --experimental-transform-types --test qa/painel/atendimento.test.mjs` passou em oito casos. TypeScript sem emissão, Prettier e ESLint no escopo passaram. Repita após a correção.
