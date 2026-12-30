# ENTREGA
Versão fc8a7dcbec1b1faf

## Resultado
- R04 · Grupos de preferências declarados com `as const`, com inferência direta dos campos e sem conversão de tuplas.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/gestao.test.mjs qa/painel/preferencias.test.mjs · 16 passaram.
- Raiz · ESLint e Prettier nos arquivos de escopo · passaram.
- Raiz · node .agents/fluxo.mjs conferir 080 · versão acima.

## Limites
- Typecheck global reservado à integração pelo Codex conforme acordo do lote.
