# ENTREGA
Versão 4d507cfc1398dbe3

## Resultado
- C1 · O verificador reproduziu a divergência inicial do app (saída 1). O OpenAPI passou na conferência canônica. Os tipos externos foram regenerados pelo gerador do pacote, sem alteração manual. O app importa `components` em `src/api/types.ts` pelo arquivo autorizado. A verificação posterior passou.
- C2 · `clientes/sincronizar.mjs` exige a raiz explícita do app e valida nome do pacote, presença de `.git` e arquivo de destino. O modo `--check` verifica sem escrever. `clientes/README.md` documenta a geração e conferência. O teste temporário de deriva em `geracao.test.mjs` comprova a detecção sem alterar tipos existentes e cobre destino errado ou ausente. A CI rápida já executa `npm --prefix clientes test` sem depender do app.
- C3 · Os comandos abaixo passaram. SHA256 de `../treinup-app/types/treinopp-api.d.ts` após geração e testes `D3094410F90F442293DDB8CD4B443025D2AD568021FDD167903943D4363FDBD8`.

## Verificações
- raiz · `node backend/api/gerar.mjs --check` · saída 0.
- raiz · `npm --prefix backend/clientes test` · saída 0, compilação estrita e 2 testes aprovados.
- raiz · `node backend/clientes/verificar.mjs backend/api/openapi.yaml ../treinup-app/types/treinopp-api.d.ts` · saída 0 após saída 1 antes da geração.
- raiz · `node backend/clientes/sincronizar.mjs ../treinup-app --check` · saída 0.
- app · `npm test` · saída 0, 11 testes aprovados, avisos de recursos experimentais e detecção de módulo do Node.
- app · `npm run typecheck` · saída 0.

## Devolução e limites
- Nenhum outro arquivo do app foi alterado por esta tarefa. A integração dos dois checkouts permanece sob responsabilidade do Codex.
