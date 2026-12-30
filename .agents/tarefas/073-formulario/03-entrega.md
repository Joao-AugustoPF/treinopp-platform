# ENTREGA
Versão 5251c1d8a7090354

## Resultado
- I02 · As margens e os espaços internos diminuem em telas pequenas. Local e capacidade compartilham a linha em xs. Status ocupa a largura disponível, com ícones ocultos em xs e seleção destacada pelo tema. O rodapé permanece fixo na janela e o conteúdo rola.
- I02 · Os pickers usam os mesmos contornos e estados do filtro. O fuso é apresentado pelo nome localizado via Intl. A conversão e validação dos horários permanecem iguais.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/dashboard.test.mjs qa/painel/aulas.test.mjs` · 17 passaram.
- Raiz · `eslint --max-warnings 0` nos dois TSX · passou.
- Raiz · `prettier --check` nos dois TSX · passou.
- Raiz · `git status --short` nos caminhos · formulário modificado e horários novo.
- Raiz · `node .agents/fluxo.mjs conferir 073` · versão acima.

## Devolução e limites
- I02 · Conferi as capturas de 320 e 390 px fornecidas na integração. A coordenação precisa repetir a medição e conferir a rolagem, o contraste e a digitação no Chromium. Não iniciei navegador ou build.
