# ENTREGA
Versão 459f2588cb7ec043

## Resultado
- I01 · O seletor exibe apenas início e fim no valor fechado. O local do horário selecionado aparece no texto auxiliar com quebra de linha. As opções mantêm horário e local.
- I02 · O status do perfil usa branco opaco e o avatar usa a cor primária da marca quando não há foto. O nome permite quebra de linha e o conteúdo do perfil se adapta à largura disponível.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/treinadores.test.mjs qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/horarios.test.mjs` · 25 passaram.
- Raiz · ESLint com `--max-warnings 0` e Prettier com `--check` nos dois arquivos corrigidos · aprovados.
- Raiz · Verificação de UTF-8 e das propriedades do seletor e do perfil nos dois arquivos · aprovada.
- Raiz · `node .agents/fluxo.mjs conferir 085` · versão acima.

## Devolução e limites
- A confirmação visual em 320 px fica para a integração. Navegador e build não executados nesta rodada.
