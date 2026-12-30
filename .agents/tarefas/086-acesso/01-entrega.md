# ENTREGA
Versão 10c5e358592ab380

## Resultado

- C1 · Primeiro acesso usa a marca existente e mantém todos os vínculos e ações. Textos longos podem quebrar nos botões de seleção.
- C2 · Diálogo mantém campos condicionais e fluxo HTTP, com conteúdo rolável e ações acessíveis no celular. Seletor mantém botão e posição, identifica o vínculo atual e limita a largura do menu.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/gestao.test.mjs qa/painel/identidade.test.mjs qa/painel/sessao.test.mjs qa/painel/navegacao.test.mjs` · 29 passaram.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` nos três arquivos · passou.
- Raiz · `node_modules/.bin/prettier.cmd --check` nos três arquivos · passou após ajuste de formatação.
- Raiz · `node .agents/fluxo.mjs conferir 086` · versão acima. Nenhum U+FFFD nos arquivos.

## Devolução e limites

- Validação visual em desktop e celular fica para a integração do lote. Não foram executados navegador, build ou operações reais.
