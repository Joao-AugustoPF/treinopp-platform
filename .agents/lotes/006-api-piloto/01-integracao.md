# CORRIGIR
Versão 016/02/b1bcffbc5128694b 017/01/66dc5fd0f3f23a04 018/01/2863b460892b870e
Reabrir 018

- I01 · 018 · A reversão da migração 011 falha no PostgreSQL. `node qa/testar.mjs` em cópia composta para o lote 006 passou na subida, mas o `down` tentou remover `cancelamento_efetivo` antes da restrição `assinaturas_academia_id_aluno_id_daterange_excl`. Nomeie a exclusão na subida e remova-a explicitamente antes das colunas na descida. Sem CASCADE. O ensaio precisa completar subida, descida e reaplicação.
- Passaram geração de OpenAPI e tipos, testes de tipos, formatação, vet e testes Go. A API HTTP aguarda a correção da migração.
