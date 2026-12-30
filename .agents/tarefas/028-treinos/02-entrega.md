# ENTREGA
Versão a5db0f6ec8b122d3

## Resultado

- R01 · A consulta envia a dificuldade exata junto de busca e paginação. A troca volta à página inicial e a contagem usa o resultado do servidor, com dificuldade no escopo. O teste cobre busca combinada e ausência do parâmetro quando desmarcado.
- R02 · O treinador consulta alunos por `treinadorId` do vínculo ativo. Sem identificador válido a consulta não é feita. A contagem inclui o vínculo no escopo. A seleção mantém a verificação local de vínculo e status e exibe o número do cadastro para distinguir homônimos. O teste cobre consultas de administrador, treinador e vínculo ausente.

## Verificações

- Raiz · `node --experimental-transform-types --test qa/painel/treinos.test.mjs` · 7 testes passaram após reproduzir a ausência da nova consulta.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/028.tsbuildinfo` · passou.
- Raiz · ESLint e Prettier `--check` nos TS/TSX da ficha · passaram.
- Raiz · `git diff --check` e `git diff --cached --check` no escopo · passaram. Git avisou sobre conversão LF/CRLF nas duas rotas.
- Raiz · `node .agents/fluxo.mjs conferir 028` · versão acima.

## Devolução e limites

- Os parâmetros de filtragem no servidor e a integração com navegador e API dependem da rodada do coordenador.
