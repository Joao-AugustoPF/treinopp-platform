# ENTREGA
Versão 2b92ce7719b92789

## Resultado
- R01 · A intenção de consulta termina após a resposta ou timeout e é invalidada ao desabilitar ou trocar o CEP externamente. A repetição exige ação explícita. O status e as ações ficam junto ao CEP, com tipografia do tema e aria-live.
- R02 · Formatadores preservam valores legados incompatíveis. Telefone distingue DDD 55 e DDI 55 sem sinal, e exporta telefoneCadastroValido. CampoBR mescla htmlInput do consumidor, incluindo atributos de acessibilidade. Testes cobrem formatos e validação.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/campos-br.test.mjs qa/painel/gestao.test.mjs qa/painel/cadastros.test.mjs` · 16 testes passaram.
- Raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0 src/components/campos-br/*.ts src/components/campos-br/*.tsx src/features/academias/gestao-campos.tsx` · passou.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check src/components/campos-br/*.ts src/components/campos-br/*.tsx src/features/academias/gestao-campos.tsx qa/painel/campos-br.test.mjs` · passou.
- Raiz · leitura UTF-8 estrita dos arquivos modificados · válida, sem U+FFFD.
- Raiz · `node .agents/fluxo.mjs conferir 089` · versão acima.

## Devolução e limites
- R01 · A identificação de troca de cadastro usa a mudança de CEP ou desabilitação. A interface não recebe identificador de cadastro. Interação visual e cancelamento serão conferidos na integração em Chromium.
