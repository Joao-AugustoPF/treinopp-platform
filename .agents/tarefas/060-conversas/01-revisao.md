# CORRIGIR
Versão 49a9ac9d991526c9

## Impedimentos

- R01 · P1 · C1 e C2 · `conversa-view.tsx` e `atendimento-view.tsx`. Após um treinador devolver sua conversa à fila ou perder o acesso, o GET pode passar a retornar 403 ou 404. SWR preserva o último `data` junto de `error`. Hoje a tela renderiza as mensagens, edição e ações anteriores junto do alerta. Feche ou invalide o detalhe e o rascunho sem acesso, atualize a lista e impeça o uso de dados revogados. Uma transferência aberta não pode permanecer acionável quando uma atualização retira a permissão ou muda o responsável esperado. Preserve texto em falhas transitórias. Corrija o foco na primeira abertura, quando o título ainda não existe no primeiro efeito.
- R02 · P1 · C1 · `dados.ts` e `regras.ts`. A API pagina as mais recentes primeiro por deslocamento. Com duas páginas de dois itens [4,3] e [2,1], a chegada de 5 e a atualização só da primeira página deixa [5,4] e [2,1]. Pedir a página seguinte traz [1]. Reproduzi a lacuna [1,2,4,5] com `mensagensOrdenadas`. Mantenha as páginas coerentes ao atualizar enquanto há histórico aberto. Teste inserção, deduplicação e mudança de estado da mesma mensagem sem sobrescrever a versão mais nova.
- R03 · P1 · C3 · `conversa-view.tsx`. Enquanto a prévia está em revisão, outra geração pode substituir a edição sem descarte explícito. Preserve a prévia até inserir ou descartar, invalide se o contexto mudar e não permita substituir uma edição sem decisão do atendente. Teste troca de contexto, bloqueio e composição. Não gere nem envie ao atualizar os dados.

## Conferência

Li os sete arquivos, as operações de atendimento e os cenários de transferência. Diffs Git e índice sem alterações rastreadas nesses arquivos novos. Na raiz, cinco testes passaram com `node --experimental-transform-types --test qa/painel/atendimento.test.mjs`. `tsc --noEmit`, ESLint e Prettier passaram. Repita após as correções.
