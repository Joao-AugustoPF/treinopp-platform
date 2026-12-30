# ENTREGA
Versão 154eb7115cbb6c39

## Resultado
- I01 · Foco mantém o texto exibido e a seleção. Na edição, separadores preservados são removidos com ajuste do cursor. Colagem e substituição integral não herdam separadores do valor anterior. Testes cobrem 119 → 129.9, 1.23, 1.234 ambíguo, colagem inválida 1.23,56 e edição de dígito no meio.
- I02 · Formulário em coluna com conteúdo rolável, título e ações visíveis, margens móveis e ícones acessíveis para adicionar e remover.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/campos-reais.test.mjs qa/painel/planos.test.mjs qa/painel/caixa.test.mjs qa/painel/financeiro.test.mjs qa/painel/treinadores.test.mjs` · 37 testes aprovados.
- raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0` nos cinco arquivos TS/TSX · aprovado.
- raiz · `node node_modules/prettier/bin/prettier.cjs --check` nos seis arquivos · aprovado.
- raiz · UTF-8 estrito, ausência de U+FFFD e `git diff --check` no escopo · aprovados.

## Devolução e limites
- Verificação visual e ensaios de seleção e gravação permanecem na integração do Codex. Nenhum build ou navegador executado.
