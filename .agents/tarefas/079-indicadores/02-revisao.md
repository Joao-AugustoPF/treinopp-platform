# CORRIGIR
Versão 5ccc600c129aead6

## Impedimentos

- I02 · P2 · C1 · src/components/indicadores/barra-indicadores.tsx. Falta acomodar rótulos na transição de 880 px. Para 1280 px de viewport, o cartão mede 900 px. Cada coluna de 180 px menos 56 de círculo, 20 de intervalo, 24 de padding e 1 de borda deixa 79 px para o título. Na captura de referência a palavra Bloqueados em Inter semibold de 16 px tem cerca de 93 px e Informação tem cerca de 87 px. O overflowWrap isolaria o fim da palavra em uma segunda linha. Ajustar somente a transição para a versão grande ou o respiro intermediário, garantindo largura de texto a partir de 100 px com o título grande. Exemplo simples, usar a versão compacta até o contêiner ter 1010 px. A grade com mínimo de 140 px e 1fr já distribui cinco itens quando há largura, então também pode simplificar removendo a regra de 760 px se redundante. Confirmarei no Chromium os rótulos inteiros em 320, 390, 768, 1280 e 1440 px.

## Conferência

Na raiz, 24/24 passaram em node --experimental-transform-types --test qa/painel/alunos.test.mjs qa/painel/comunicacao.test.mjs, ESLint, Prettier e git diff --check sem erros. A grade e a leitura das duas fontes permanecem coerentes. Manter a atualização restrita à largura útil e aos componentes.
