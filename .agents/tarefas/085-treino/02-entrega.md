# ENTREGA
Versão e0d959bac082edc0

## Resultado
- R01 · Removidos limites dinâmicos de horário. O calendário mantém a faixa original, com controles nas cores do tema e células compactas.
- R02 · Aluno selecionado identificado por extenso. Histórico e edição acomodam nomes longos, com início, fim e local separados e ação de reagendamento destacada. O seletor permite quebra de linha no valor fechado.
- R03 · Status em Label, edição destacada e ficha completa em seção expansível por exercício. Registro de série permanece junto aos dados da prescrição. Diálogo de prescrição ocupa a tela no celular e identifica os dados gerais.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/treinadores.test.mjs qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/horarios.test.mjs` · 25 passaram.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` e `node_modules/.bin/prettier.cmd --check` nos cinco arquivos corrigidos · aprovados após ajuste de importações.
- Raiz · `git diff --check` · sem erros.
- Raiz · validação UTF-8 estrita dos cinco arquivos corrigidos · válida.
- Raiz · `node .agents/fluxo.mjs conferir 085` · versão acima.

## Devolução e limites
- A leitura visual em 320 e 1440 px permanece para a revisão do Codex. Sem navegador ou build nesta rodada.
