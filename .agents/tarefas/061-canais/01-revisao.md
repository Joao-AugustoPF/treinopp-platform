# CORRIGIR
Versão 3f9f781b4447d628

## Impedimentos

- R01 · P1 · C3 · `respostas-rapidas.tsx`. Durante POST ou PUT, consigo continuar editando os campos. O retorno fecha o diálogo descartando a alteração posterior. Em caso de lista ainda em carregamento ou com erro, a criação monta uma lista só com o item adicionado e impede conferir os demais. Bloqueie alterações enquanto salva, preserve dados em falha e mantenha a lista coerente sem substituir registros desconhecidos por uma lista parcial. Permita quebra de palavras longas no título e no atalho. Proteja também os campos da conexão oficial durante o envio.
- R02 · P2 · C1 e C3 · `regras.ts` e `canal-whatsapp.tsx`. Em Node, `dadosResposta` rejeitou 2.049 emojis simples que cabem nos 4.096 caracteres aceitos por `textoRespostaValido`. Conte pontos de código e cubra limite e excesso, título e caracteres de controle proibidos. A tela oferece «Renovar QR» e «Obter QR» simultaneamente quando o servidor já está conectando ao abrir o painel. Um dos botões continua habilitado mesmo quando Evolution está indisponível. Exponha apenas a ação válida, inclusive em nova entrada na tela, e teste estado de conexão pendente, troca de provedor e indisponibilidade. Evite o cast do valor do select sem validação.

## Conferência

Li oito arquivos, contrato, diffs e índice. Na raiz, `node --experimental-transform-types --test qa/painel/canais.test.mjs` passou 3/3. TypeScript com cache independente, Prettier e ESLint passaram na repetição do coordenador. Preserve o isolamento de papel e o QR só em memória.
