# CORRIGIR
Versão a8708637848dcab3

- R01 · P1 · C2/C3 · O teste de git check-ignore --no-index na raiz para backend/dev/logs/privado.json e backend/qa/navegador/dist/index.html e no app para app-example/index.tsx deixou de identificar arquivos locais. As trocas para /logs/, /pids/, /out/ e /dist/ e a retirada de app-example expõem saídas antes ignoradas sem evidência de produto ali. Manter as regras anteriores, remover a exceção hipotética public/catalogo/dist do teste e cobrir logs e dist em subpastas. Cobrir também bancos locais no app, hoje state.sqlite está visível. Manter o app-example anterior.

Conferidos inventário, hashes, atributos, mudanças e testes da entrega. O teste original passou, mas reproduzi esta regressão fora dos casos cobertos. Repetir todas as verificações da ficha.
