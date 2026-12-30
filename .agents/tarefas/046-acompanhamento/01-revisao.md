# CORRIGIR
Versão 220ae5df2a035211

- R01 · P2 · C3. Em `qa/cenarios/acompanhamento.mjs:32`, `second` pede o detalhe na academia A, onde não tem vínculo, mas o teste espera 404. A requisição passa antes por acesso.Require e deve retornar 403. Verificar 404 também usando o ID do aluno de A na rota B para o titular de B.
- R02 · P2 · C1. As duas listas retornam apenas page e pageSize. O padrão de paginação em `backend/api/README.md` é items e total. Inclua total real nas duas consultas com os mesmos filtros, inclusive em página vazia e para o treinador limitado. Preservar page/pageSize se desejado, alinhar OpenAPI e conferir no cenário. Use nomes claros, separar funções com linhas em branco.
- Vet, testes Go e sintaxe passaram na primeira versão. A visão de atividade e os limites de acesso estão coerentes.
