# ENTREGA
Versão d33ee48d1386bf6d

## Resultado
- C1 · CampoBR e formatadores exibem máscaras, preservam excedentes e permitem edição com cursor. CPF auxiliar valida dígitos sem impor regra ao cadastro. Testes em campos-br.test.mjs.
- C2 · CamposDeEndereco inicia pelo CEP, consulta após edição com debounce, timeout e cancelamento. A mescla protege campos manuais, preserva número e complemento e oferece aplicação explícita em conflitos. ErroGestao preservado.
- C3 · Testes puros cobrem máscaras, CPF, respostas completas, incompletas e inválidas e mescla com campos manuais.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/campos-br.test.mjs qa/painel/gestao.test.mjs qa/painel/cadastros.test.mjs` · 15 testes passaram.
- Raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0 src/components/campos-br/*.ts src/components/campos-br/*.tsx src/features/academias/gestao-campos.tsx` · passou.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check src/components/campos-br/*.ts src/components/campos-br/*.tsx src/features/academias/gestao-campos.tsx qa/painel/campos-br.test.mjs` · passou.
- Raiz · leitura UTF-8 estrita dos cinco arquivos modificados · válida, sem U+FFFD.
- Raiz · `node .agents/fluxo.mjs conferir 089` · versão acima.

## Devolução e limites
- Consulta real e interação visual ficam para a integração em Chromium com respostas simuladas. Não foram executadas nesta tarefa.
