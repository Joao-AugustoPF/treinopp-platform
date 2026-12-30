# ENTREGA
Versão f0a252c7ae841582

## Resultado
- P1 · A consulta de aulas de administrador e recepção envia proximas=true antes da paginação. Teste cobre ambos os papéis e garante ausência do filtro nas demais consultas.
- P2 · A referência temporal é atualizada ao recuperar foco ou visibilidade e a cada minuto em primeiro plano. A chave SWR permanece estável e o card aguarda o resultado da referência atual.
- P2 · Eventos usam os tipos da API. Avaliações sem nome permanecem visíveis com o texto alternativo, cobertas por teste.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/dashboard.test.mjs · 5 testes passaram.
- Raiz · Prettier e ESLint nos dois arquivos TS alterados · passaram.
- Raiz · node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/033.tsbuildinfo · passou.
- Raiz · node .agents/fluxo.mjs conferir 033 · versão acima.

## Devolução e limites
- O filtro proximas depende da implementação da API anunciada pelo coordenador. A comparação visual e os ensaios com a API real permanecem na integração.
