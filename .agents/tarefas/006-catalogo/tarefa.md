# 006 · Treinadores e exercícios

Leia o [acordo comum](../../lotes/002-acesso/integracao.md). Escopo exclusivo de escrita em `backend/internal/catalogo/`, `backend/db/migrations/004_catalogo.up.sql`, `backend/db/migrations/004_catalogo.down.sql`.

- C1 · `POST /v1/academias/{id}/treinadores` por admin com `{nome,email,usuarioId?}`. E-mail normalizado único por academia. Opcionalmente associe um usuário com vínculo já ativo na mesma academia e acrescente o papel treinador em transação. Nunca promova pessoa de outra academia. Permitir pré-cadastro sem ligação a uma conta. `GET` da lista por membro ativo, omitir e-mail e dados pessoais para alunos.
- C2 · `POST /v1/academias/{id}/exercicios` com `{nome,descricao?}` por treinador ou admin, evitar duplicidade normalizada no mesmo contexto. `GET` de exercícios por membro ativo. Listas com paginação estável e filtro literal `q` por nome antes do total.
- C3 · Migração reversível com chaves compostas e restrições. Escrever testes de validação e de casos de erro. Coordenar uso de paginação e validação com 005 para evitar duplicação. Não permitir que o JSON selecione academia diferente da URL.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 006`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
