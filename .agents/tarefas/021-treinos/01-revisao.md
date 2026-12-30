# APROVADA
Versão 5a6c27555604cc88

## Conferência

- C1 · Li a implementação, contratos, documentação, cenários e par SQL. Os dados da ficha e do nome são copiados na atribuição. A edição bloqueia o treino para conferir séries, protege exercícios já executados e exige itens ativos da mesma academia. A conclusão verifica a quantidade de séries por item.
- C2 e C3 · Avaliação do titular exige faixa publicada no fuso da academia. O bloqueio do aluno e do treinador serializa as consultas de limite e disponibilidade. A agenda restringe a equipe, e a lista de horários para alunos omite outras pessoas. Conferi caminhos de sucesso, concorrência, cancelamento, arquivamento, vínculo e acesso cruzado no cenário.
- Em backend, conferi gofmt, go vet e go test -count=1 de agenda e treinos, leitura das duas partes JSON e node --check qa/cenarios/treinos.mjs. Também executei com overlay um teste independente para 100 e 101 séries, instante sem offset e offsets inválidos. Passaram. Conferi as duas formas de git diff, arquivos novos e versão da entrega.
- O ensaio integrado ainda deve confirmar a reversão e os efeitos concorrentes no PostgreSQL. Como melhoria de desempenho, medir a busca de horários de cinco minutos e agrupar a consulta de faixas ocupadas se necessário.
