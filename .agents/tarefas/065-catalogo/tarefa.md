# 065 · Dados reais e edição por academia

Leia o [acordo comum](../../lotes/023-biblioteca/integracao.md). Escopo exclusivo de escrita em `backend/internal/treinos/equipamentos.go`, `backend/internal/treinos/equipamentos_test.go`, `backend/internal/treinos/treinos.go`, `backend/internal/catalogo/listas.go`, `backend/internal/catalogo/filtros.go`, `backend/internal/catalogo/filtros_test.go`, `backend/db/migrations/032_equipamentos.up.sql`, `backend/db/migrations/032_equipamentos.down.sql`, `backend/qa/cenarios/treinos.mjs`, `backend/qa/cenarios/exercicios.mjs`.

C1 · Implementar o contrato da base com migração aditiva reversível que preserve todas as linhas e vínculos. Tipo e imagem opcionais com restrições, valores exatos. Evitar barra em literal SQL. POST continua aceitando só nome. PUT substitui campos de uma linha ativa sem tocar no histórico. Respeitar papéis, isolamento e conflitos de nome. Não alterar regras de arquivamento.
C2 · Listagem paginada de equipamentos com busca literal e filtros e ordenação conforme o acordo, totais incluindo totalExercicios por tipo na própria academia. Sem N+1. Exercícios ativos filtrados por músculo principal e equipamento, combináveis com q e dificuldade. Permitir ordem de destaque opt-in por IDs MoveKit válidos mantendo ordem legada por padrão, validar entradas e parametrizar todo SQL.
C3 · Cobrir regras unitárias e cenários PostgreSQL reais com GET, POST, PUT, combinações e ordem, contagem após arquivamento, inválidos, conflito, academia alheia e acesso negado, manter suítes anteriores. O coordenador executa PostgreSQL.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 065` e `node .agents/fluxo.mjs conferir 065` na raiz.
