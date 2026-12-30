# CORRIGIR
Versão 209b787a0e785716

## Impedimentos
- R01 · P1 · C2 · src/features/alunos/aluno-foto.ts. Em Node com arquivo e transmissor devolvendo undefined ou null a função chamou salvar sem ID ou com remoção. Um upload com resposta inesperada pode perder a foto anterior. Rejeitar IDs que não sejam inteiros seguros positivos antes de memorizar, sem chamar salvar. Testar null, undefined, zero e nova tentativa válida.
- R02 · P2 · C1 · aluno-form.tsx duplica o ID aluno-endereco. O Accordion gera o id da região a partir de aria-controls (node_modules/@mui/material/Accordion/Accordion.js linha 216). Retirar o ID no AccordionDetails, manter nome e relação acessíveis. Dar um único nome acessível à janela sem incluir o botão Fechar. Os dois progressos gráficos auxiliares de aluno-card.tsx precisam ser decorativos ou ter um nome útil.
- R03 · P1 · C3 · Acompanhamento esconde a paginação quando uma página após a primeira fica vazia, inclusive se os dados mudam. O código anterior permitia voltar. Oferecer volta à primeira página com os filtros aplicados na lista e no histórico nesses casos. Preservar o estado vazio normal e os seletores.

## Verificações
Inspecionei os 16 arquivos, registro e escopo. Na raiz testes de alunos e acompanhamento 18/18, Prettier --check, ESLint --max-warnings 0 e node scripts/icones.mjs --check passaram. O ensaio adicional de salvarAlunoComFoto chamou o callback indevidamente nos dois casos, reproduzido com node --experimental-transform-types --input-type=module -e e File fictício.
