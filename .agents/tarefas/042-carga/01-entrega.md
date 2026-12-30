# ENTREGA
Versão 6ba476f436200713

## Resultado
- C1 · `backend/qa/carga.mjs` prepara a base e a API pelos auxiliares locais, reaproveita `checkAccess` e mede 120 leituras em quatro categorias, com até seis simultâneas e quatro leituras de aquecimento separadas. Rejeita argumentos.
- C2 · As leituras conferem status e conteúdo, paginação, busca por alias, mínimo de 708 exercícios e isolamento. O relatório contém totais, pico de concorrência, mediana, p95 e máximo por categoria, com relógio monotônico e autenticação sintética local. A medição falha sem retentativas e aguarda pedidos em andamento antes do descarte.
- C3 · `backend/qa/carga.test.mjs` cobre percentis, limites, contabilização, falha de rede e respostas inválidas sem rede.

## Verificações
- `backend/` · Node v22.14.0, `node --check qa/carga.mjs` e `node --check qa/carga.test.mjs` · ambos passaram.
- `backend/` · `node --test qa/carga.test.mjs` · 4 testes passaram.
- `backend/` · `node qa/carga.mjs --host=example.invalid` · argumentos rejeitados com código 1 antes de iniciar o ensaio.
- Raiz · `node .agents/fluxo.mjs conferir 042` · versão 6ba476f436200713, dois arquivos de implementação no escopo.
- Leitura dos dois arquivos novos e `git diff --check -- qa/carga.mjs qa/carga.test.mjs` em `backend/` · sem erros de espaço no diff rastreado.

## Devolução e limites
- Integração com PostgreSQL e API locais permanece para execução pelo Codex com Docker, conforme o acordo do lote. Nenhum servidor ou Docker foi iniciado nesta rodada.
