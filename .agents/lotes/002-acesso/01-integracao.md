# INTEGRADA
Versão 004/02/cdefea679e8d0399 005/01/fdf2136ecd8ac938 006/02/3ba492b452938c99

- Git e `yarn tsc --noEmit` confirmaram o painel preservado. Sem diferenças de critérios entre o início e o fim da integração.
- Formatação, módulos, vet, testes dos seis pacotes e build em Go passaram. Os nove testes do contrato e a comparação de `/healthz` contra o servidor real também passaram. Sem banco configurado, as rotas de domínio ficam desativadas. A API de teste liberou a porta 8080 em 0,031 s ao ser interrompida.
- O ensaio de acesso executou a API compilada na porta dinâmica 63029 e PostgreSQL em projeto descartável com senha aleatória, loopback e quatro migrações aplicadas, revertidas e reaplicadas. Foram recriadas oito tabelas. Projeto `treinopp-qa-692daf4a-df97-4e6b-afff-8f92301d4b0c` encerrado com remoção do próprio volume.
- Usando chaves de teste temporárias, validei token ausente, expirado, audiência e emissor divergentes, tipo inadequado e sujeito autenticado. Conferi duas academias, papel admin, convite substituído, corrida de duas contas pelo mesmo convite com uma vencedora, rejeição de reutilização, revogação efetiva e ausência de reativação implícita.
- Com 23 alunos, páginas de 10, 10, 3 e 0 com total 23, sem repetição. Filtros literais e isolamento de e-mail por academia, papel treinador, dados omitidos para alunos e exercícios exclusivos da academia também passaram. O ensaio pode ser repetido em `backend/qa/`. A integração com o emissor real e os clientes permanece para a etapa de produto.
