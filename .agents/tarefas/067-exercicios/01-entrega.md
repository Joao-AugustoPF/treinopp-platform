# ENTREGA
Versão 89b25b096ebb3134

## Resultado
- C1 · Catálogo em grade e lista, busca paginada, filtros removíveis e destaques. A consulta é coberta em qa/painel/biblioteca.test.mjs.
- C2 · Ficha e formulário laterais, atributos, sinônimos, crédito, vídeo privado e confirmação de arquivamento. A seleção impede duplicação e oculta edição. Testes de permissões e mídia em biblioteca.test.mjs.
- C3 · Ensaio do painel atualizado para o rótulo Exercícios e ficha lateral, preservando busca, falha, nova tentativa, crédito, fechamento e larguras 390 e 1440.

## Verificações
- raiz · node --experimental-transform-types --test qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs · 12 passaram.
- raiz · ESLint --max-warnings 0 nos arquivos src atribuídos · passou.
- raiz · Prettier --check no escopo alterado · passou.
- raiz · node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/067.tsbuildinfo · passou.
- raiz · node --check backend/qa/navegador/painel.cjs · passou.
- raiz · git status --short no escopo · alterações restritas aos caminhos atribuídos.

## Devolução e limites
- O ensaio real de navegador e a comparação visual em desktop e celular, nos temas claro e escuro, ficam para a integração da coordenação, conforme o acordo. Não executei servidores ou navegador.
