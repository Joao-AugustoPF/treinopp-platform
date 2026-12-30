# ENTREGA
Versão fbed17a55674908b

## Resultado

- C1 · O diálogo limita sua altura à janela, permite rolagem e quebra textos longos no estado vazio e nos resultados. O botão Fechar atende toque e teclado. Permanecem Ctrl+K, Esc, foco do diálogo e links.
- C2 · As telas 403, 404 e 500 têm títulos semânticos em português, ilustrações e animações existentes e retorno ao painel. O aviso interno mantém Acesso negado e oferece retorno seguro. A condição do guard permanece intacta. O cabeçalho mantém marca e privacidade com espaçamento compacto.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/navegacao.test.mjs qa/painel/identidade.test.mjs qa/painel/preferencias.test.mjs` · 15 passaram.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` nos sete arquivos alterados · passou após corrigir ordem de imports.
- Raiz · `node_modules/.bin/prettier.cmd --check` nos sete arquivos alterados · passou.
- Raiz · leitura UTF-8 dos sete arquivos alterados · nenhum U+FFFD.
- Raiz · `node .agents/fluxo.mjs conferir 087` · versão acima.

## Devolução e limites

- Os testes existentes não cobrem diretamente a altura do diálogo nem os atalhos. A comparação visual em desktop e celular e a confirmação dos atalhos ficam para a integração no Chromium, conforme o acordo.
