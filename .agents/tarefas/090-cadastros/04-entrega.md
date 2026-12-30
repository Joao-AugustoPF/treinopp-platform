# ENTREGA
Versão 6c611b5661a7eedd

## Resultado
- I01 · O sinal de entrada alterada usa useRef. onInputCapture registra a alteração sem provocar renderização síncrona. A confirmação de descarte consulta o sinal junto com isDirty e o estado da foto.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/gestao.test.mjs qa/painel/alunos.test.mjs qa/painel/treinadores.test.mjs qa/painel/cadastros.test.mjs qa/painel/validacoes-cadastro.test.mjs · 41 passaram.
- Raiz · node node_modules/eslint/bin/eslint.js --max-warnings 0 nos oito arquivos TS/TSX atribuídos · passou.
- Raiz · node node_modules/prettier/bin/prettier.cjs --check nos nove arquivos alterados · passou.
- Raiz · node .agents/fluxo.mjs conferir 090 · versão acima.

## Devolução e limites
- A digitação e colagem do primeiro valor em cadastro novo e edição, inclusive endereço, serão verificadas pelo Codex no Chromium. Não executei navegador ou build conforme o acordo.
