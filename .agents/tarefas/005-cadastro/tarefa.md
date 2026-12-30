# 005 · Academias, cadastro e convite de aluno

Leia o [acordo comum](../../lotes/002-acesso/integracao.md). Escopo exclusivo de escrita em `backend/internal/cadastro/`, `backend/db/migrations/003_cadastro.up.sql`, `backend/db/migrations/003_cadastro.down.sql`.

- C1 · `POST /v1/academias` autenticado com `{nome,fuso?}` cria academia, vínculo e papel admin numa transação. Validar nome e fuso IANA. `GET /v1/academias/{id}` por membro ativo retorna id, nome, fuso.
- C2 · `POST /v1/academias/{id}/alunos` por admin ou recepcao com `{nome,email,telefone,dataNascimento}` obrigatórios. Data civil válida, não futura. Rejeitar duplicatas de e-mail na mesma academia. Permitir cadastro antes do login, impedir associação fora do vínculo ativo. `GET` no mesmo caminho para admin, recepcao e treinador, filtro literal `q` por nome ou e-mail antes de paginar, ordem estável, total inclusive em página vazia e proteção contra dados de outra academia.
- C3 · `POST /v1/academias/{id}/alunos/{alunoId}/convites` por admin ou recepcao emite credencial aleatória de uso único com validade curta e sem registro em logs. Retorne `{token}` uma vez, 201. Persistir só resumo do token, invalidar anteriores e nunca confiar no email para conceder papel. `POST /v1/convites/aceitar` com `{token}` e identidade verificada cria ou aproveita um vínculo ativo e papel aluno, associa o cadastro em transação e devolve 204. Impedir repetição, troca de dono, reativação e associação cruzada. Não enviar email real.
- C4 · Migrações de subida e descida, testes de validação e paginação. Implemente interfaces e códigos do acordo. Dados de outro clube não podem aparecer na consulta.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 005`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
