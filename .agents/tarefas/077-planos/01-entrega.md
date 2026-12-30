# ENTREGA
Versão b492f48181a8e3a9

## Resultado
- C1 · Catálogo responsivo em cartões com nome, preço, duração, situação, condições e ações autorizadas. Busca com debounce, filtro, ordenação e paginação preservados. Controle financeiro abaixo da lista. Testes de filtro, ordenação e paginação em planos.test.mjs.
- C2 · Diálogo com título e ícone Solar, campos em duas colunas a partir de sm, conteúdo rolável e ações acessíveis. Confirmação ao sair, foco em erro, proteção contra envio duplo e estado local por academia. Testes de esquema e conversão de preço com vírgula em planos.test.mjs.
- C3 · Testes de preço, contrato, erros e permissões em planos.test.mjs e financeiro.test.mjs.

## Verificações
- raiz · node --experimental-transform-types --test qa/painel/financeiro.test.mjs qa/painel/planos.test.mjs · 14 testes aprovados.
- raiz · node_modules/.bin/eslint.cmd --max-warnings 0 nos TS/TSX alterados · aprovado após correções de importação.
- raiz · node_modules/.bin/prettier.cmd --check nos TS/TSX e teste alterados · aprovado.
- raiz · node .agents/fluxo.mjs conferir 077 · versão acima.

## Devolução e limites
- Comparação visual após alterações e integração reservadas ao Codex conforme acordo. Sem navegador, build ou serviços externos.
