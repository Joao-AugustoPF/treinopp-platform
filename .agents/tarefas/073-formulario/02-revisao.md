# APROVADA
Versão 1370ca0a8919b0a4

R01 resolvido com DialogTitle independente e nome da janela por ID. R02 resolvido com derivação única por início, fim e fuso e erros separados. Revisei os dois arquivos e os diffs comparando com a base, incluindo o guard de envio, defaults, payload e estados dos seletores. Na raiz repeti node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs com 16/16, inclusive capacidade zero e fim igual ao início. ESLint --max-warnings 0 e Prettier --check aprovados nos dois TSX. Nome acessível, digitação parcial, conversão na requisição e disposição do diálogo ficam sob ensaio de integração.
