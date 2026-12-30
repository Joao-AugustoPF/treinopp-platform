# 096 · Sincronização do Expo

C1 · Reproduzir a divergência do app. Conferir OpenAPI e regenerar ../treinup-app/types/treinopp-api.d.ts pelo gerador canônico, sem mudança manual ou alteração das operações. Examinar o uso real pelos consumidores e avisar se precisar de outro arquivo. O plano autoriza somente esse caminho no app.

C2 · Facilitar sincronização e verificação repetível dos dois clientes com comandos documentados que falhem no destino errado ou ausente e em divergência. Manter CI e testes de um único repositório independentes do irmão. Reutilizar scripts existentes. Cobrir regressão com teste de deriva em arquivo temporário. Nenhuma cópia de contrato além das duas já previstas.

C3 · Rodar node backend/api/gerar.mjs --check, npm --prefix backend/clientes test, node backend/clientes/verificar.mjs backend/api/openapi.yaml ../treinup-app/types/treinopp-api.d.ts, e no app npm test e npm run typecheck. Registrar SHA256 dos tipos externos.
