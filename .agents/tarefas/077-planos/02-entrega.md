# ENTREGA
Versão a7d20e56ec6791f3

## Resultado
- R01 · Reproduzida perda de centavo no limite. A entrada é rejeitada quando a conversão de volta altera os centavos. O texto permanece no campo com erro. Nome, preço, duração e situação são obrigatórios e identificados no formulário.
- R02 · Condições longas têm prévia e botão acessível para expandir e recolher. Planos arquivados podem ser editados para reativação. Nome e preço quebram linha, busca tem ícone, resultados usam singular, estado vazio usa EmptyContent e respeita o perfil. Arquivamento usa diálogo em português e bloqueia fechamento durante envio. Paginação tem rótulos em português e quebra em telas estreitas.

## Verificações
- raiz · node --experimental-transform-types --test qa/painel/financeiro.test.mjs qa/painel/planos.test.mjs · 15 testes aprovados. O teste de limite falhou antes da correção.
- raiz · node_modules/.bin/eslint.cmd --max-warnings 0 nos TS/TSX alterados · aprovado.
- raiz · node_modules/.bin/prettier.cmd --check nos arquivos alterados · aprovado.
- raiz · git diff --check -- src/features/gym-plans qa/painel/planos.test.mjs · aprovado.
- raiz · node .agents/fluxo.mjs conferir 077 · versão acima.

## Devolução e limites
- Verificação visual e de integração permanece com o Codex. Sem navegador, build ou serviços externos.
