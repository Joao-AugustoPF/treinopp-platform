# ENTREGA
Versão a8589c01d43a22ec

## Resultado

- I01 · A lista de abas agora usa intervalo de 12 px em celular e 28 px a partir de sm. O recuo horizontal é zero em celular e 4 px em telas maiores. Ícone e texto mantêm 8 px. A cor ativa e o indicador usam #78adff pelo seletor CSS do modo escuro. Rolagem e teclado preservados.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/equipamentos.test.mjs` · 15 passaram.
- Raiz · `npx eslint src/features/treinos/treinos-lista.tsx --max-warnings 0` · passou.
- Raiz · `npx prettier --check src/features/treinos/treinos-lista.tsx` · passou.

## Devolução e limites

- I01 · O tema adicionava espaçamento às abas e a condição JavaScript de modo não acompanhava as variáveis CSS. Sobrescritas locais corrigem ambos. A confirmação visual em 390 e 1440 px nos dois modos fica para a integração.
