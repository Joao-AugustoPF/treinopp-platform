# CORRIGIR
Versão 051/02/7760a4dec1149538 052/01/2f944671baf0d7c7 053/02/72f20d862fd81366
Reabrir 053

- I02 · 053 · C3 · `backend/qa/cenarios/fiscal.mjs:107`. O PUT do aluno com cpf vazio é aceito no transporte mas viola o schema da operação. Reproduzi também em banco isolado. Envie a representação sem a propriedade opcional cpf, que o PUT traduz para NULL. Preserve o teste de dados_pendentes, confirme que nenhum envio aconteceu e que a restauração permite retomar.
- O roteiro integrado em backend passou nas verificações Go, build, testes Node e 25 migrações. I01 resolvido na QA conjunta, inclusive disputa por número. A QA interrompeu na validação fiscal. Exercitei também prescricao-ia isoladamente com sucesso em PostgreSQL.
