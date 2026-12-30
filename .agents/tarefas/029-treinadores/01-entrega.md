# ENTREGA
Versão 359fadf9bef93601

## Resultado
- C1 · Listagem MUI com busca, filtros e paginação remotos, cadastro, edição, inativação, ativação e perfil com links para agenda, avaliações, treinos e alunos. Os dados vêm do contrato em `treinadores-dados.ts`. O teste de busca e o de formulário cobrem os mapeamentos e erros.
- C2 · Agenda FullCalendar com compromissos de aulas e avaliações no fuso da academia. O editor semanal lê e grava dias, minutos, duração, intervalo e local. A edição depende do papel e do `membership.treinadorId`. Os testes cobrem acesso, sobreposição, limites e conversão de fuso.
- C3 · Busca paginada de alunos, histórico por aluno, criação, reagendamento e cancelamento de avaliações. O agendamento seleciona horários disponíveis e apresenta conflito da API. Métricas e avaliações físicas ficam em seção separada do treinador responsável, com registro e exportação de PDF. Os testes cobrem acesso, períodos, erros e unidades das medidas.
- C4 · Regras puras em `treinadores-regras.ts`, transporte e cache por conta, academia e papel em `treinadores-dados.ts`. Foram retirados hooks e componentes legados sem consumidores. Tipos ainda usados pelas rotas antigas e a capa de perfil foram preservados.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/treinadores.test.mjs` · 7 testes aprovados.
- raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/029.tsbuildinfo` · aprovado.
- raiz · Prettier com `--write` e ESLint com `--fix` seguido de ESLint nos 15 arquivos TypeScript alterados · aprovados.
- raiz · `git diff --check -- src/features/treinadores 'src/app/(private)/treinador' qa/painel/treinadores.test.mjs` · sem erros. Diff em estágio vazio.
- raiz · `node .agents/fluxo.mjs conferir 029` · versão acima.

## Devolução e limites
- O contrato oferece histórico de avaliações por aluno. A tela exige a seleção do aluno e filtra as avaliações pelo treinador da rota. Uma listagem completa por treinador, inclusive de alunos sem vínculo atual, depende de endpoint específico.
- As rotas são `/treinador/list`, `/treinador/[id]`, `/treinador/[id]/agenda`, `/treinador/[id]/avaliacoes` e a rota de reagendamento com `alunoId` na consulta. O menu permanece fora deste escopo.
- Testes com API real, conflito concorrente e conferência visual em desktop e celular ficam para a integração do Codex conforme o acordo do lote.
