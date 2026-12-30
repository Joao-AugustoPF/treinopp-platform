# ENTREGA
Versão 7e580d1d99452d96

## Resultado
- I01 · O título da janela tem um único ID no DialogTitle, com ícone e botão Fechar como irmãos. A faixa da foto usa avatar azul suave, ações e legenda. Nome e e-mail, telefone e nascimento e CPF, treinador e status e limite ocupam três linhas no desktop, com adaptação para telas menores.
- I01 · A ficha mostra Limpar e a contagem somente quando há busca ou filtro ativo. Os indicadores usam a forma singular para um aluno e texto com contraste do tema.
- I01 · O acompanhamento apresenta propósito e regra em textos curtos, mantém campo e botão lado a lado e reduz a ilustração do estado vazio. A regra informa que inativos aparecem sempre e que a contagem dos ativos parte da última atividade ou do cadastro.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/alunos.test.mjs qa/painel/acompanhamento.test.mjs` · 20 passaram, 0 falhas.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` nos 14 arquivos TS/TSX da rodada · passou.
- Raiz · `node_modules/.bin/prettier.cmd --check` nos mesmos arquivos e nos dois testes · passou.
- Raiz · `node scripts/icones.mjs --check` · 72 ícones locais conferidos.
- Raiz · `node_modules/.bin/tsc.cmd --noEmit --incremental false --pretty false` · passou.
- Raiz · `git diff --check -- src/features/alunos src/features/acompanhamento qa/painel/alunos.test.mjs qa/painel/acompanhamento.test.mjs` · passou.

## Devolução e limites
- A comparação visual das capturas orientou os ajustes. A verificação no navegador e a integração do lote ficam com o Codex.
