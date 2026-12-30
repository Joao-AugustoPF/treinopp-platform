# 009 · Treinos, progresso e avaliações

Leia o [acordo comum](../../lotes/003-operacao/integracao.md). Escopo exclusivo de escrita em `backend/internal/treinos/`, `backend/db/migrations/007_treinos.up.sql`, `backend/db/migrations/007_treinos.down.sql`.

- C1 · `POST /modelos-treino` por admin ou treinador com `{nome,exercicios:[{exercicioId,series,repeticoes,pesoGramas}]}`. `PUT /modelos-treino/{modeloId}` com mesmos campos, 204. `POST /treinos` com `{alunoId,modeloId}` cria cópia da prescrição. `GET /treinos/{treinoId}` para equipe autorizada e aluno titular, com `exercicios` e `seriesRealizadas`. `GET /alunos/{alunoId}/treinos` para listar. Proibir acesso de outro aluno ou academia.
- C2 · `POST /treinos/{treinoId}/series` com `{exercicioId,serie,repeticoes,pesoGramas}` pelo próprio aluno ou treinador autorizado. Conferir limites e pertinência à prescrição. Não duplicar registro da mesma série. Edição posterior do modelo não afeta séries feitas nem o treino atribuído.
- C3 · `POST /avaliacoes` com `{treinadorId,alunoId,inicio,fim,local}` por admin, recepcao ou treinador autorizado, impedindo sobreposição do treinador por restrição de intervalo PostgreSQL (btree_gist). `GET /alunos/{alunoId}/avaliacoes` para titular ou equipe autorizada. `DELETE /avaliacoes/{avaliacaoId}` autorizado com 204 libera a vaga mantendo histórico. Não incluir dados clínicos ainda.
- C4 · Toda atribuição e edição de múltiplas linhas precisa ser transacional. Cobrir datas, lista vazia e valores fora dos limites. Registrar no README as regras e formato JSON do detalhe.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 009`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
