# ENTREGA
Versão bd03ae6dacc70114

## Resultado
- C1 · BarraIndicadores e Indicador compartilham distribuição, largura mínima, círculo, ícones, tipografia e divisórias. A região rolável recebe foco por teclado. A margem fica na página de Alunos, com o mesmo afastamento da pilha de Avisos. Conferência visual em desktop e celular permanece para a integração.
- C2 · Alunos mantém contagens, descrições e percentuais arredondados da página. Avisos mantém tipos, proporções e formatação. Testes de proporção e estados vazios em qa/painel/alunos.test.mjs e qa/painel/comunicacao.test.mjs.

## Verificações
- raiz · node --experimental-transform-types --test qa/painel/alunos.test.mjs qa/painel/comunicacao.test.mjs · 24 passaram.
- raiz · node_modules/.bin/eslint.cmd --max-warnings 0 nos TS/TSX da tarefa · passou.
- raiz · node_modules/.bin/prettier.cmd --check nos arquivos da tarefa · passou.
- raiz · node .agents/fluxo.mjs conferir 079 · versão acima.

## Devolução e limites
- Sem navegador ou build, conforme acordo. Conferir dimensões, foco, temas e espaçamento na integração.

- Scrollbar existente usa SimpleBar e não expõe propriedades do nó rolável para o rótulo acessível. A região nativa mantém foco e rolagem por teclado diretamente. A largura mínima de 200 px e flex distribuem as cinco colunas igualmente, com rolagem em telas estreitas.

