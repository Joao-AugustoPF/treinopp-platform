# ENTREGA
Versão af079a73ee5e40b5

## Resultado

- R01 · Limpar redefine filtros, pesquisa, período e página. Os seletores de tipo e status têm rótulos acessíveis e largura adaptada à tela estreita.
- R02 · O seletor usa resultados remotos sem filtragem local, limpa a busca ao limpar ou selecionar e distingue homônimos pelo identificador. A grade envia `treinadorId` e reinicia a paginação ao mudar o filtro. O teste cobre a consulta filtrada e sua limpeza.
- R03 · Removidos store, schema, tabela de filtros e menu de ordenação sem consumidores. Os tipos legados exigidos fora do escopo permanecem. O detalhe usa datas em português e cartões de reserva no celular.

## Verificações

- raiz · `node --experimental-transform-types --test qa/painel/aulas.test.mjs` · 7 testes aprovados.
- raiz · Prettier e ESLint nos arquivos TypeScript alterados de 030 · concluídos, sem erros ou avisos.
- raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/030.tsbuildinfo` · aprovado.
- raiz · `rg` pelos nomes dos arquivos removidos em `src` · sem referências.
- raiz · `git diff --check` e `git diff --cached --check` no escopo · sem erros.
- raiz · `node .agents/fluxo.mjs conferir 030` · versão acima.

## Devolução e limites

- R02 · A busca por e-mail de aluno existe na API. Para treinador, `backend/internal/catalogo/listas.go:165` pesquisa apenas nome. O seletor já encaminha o texto ao servidor e respeita a resposta. A busca por e-mail de treinador depende de correção da API pelo responsável, comunicada ao Codex.
- A comparação visual e a integração real em desktop e celular permanecem para a rodada conjunta do Codex.
