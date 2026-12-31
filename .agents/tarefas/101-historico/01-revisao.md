# APROVADA
Versão 1f79f23f95c7ab40

## Aceite individual
- C1. Conferi o gatilho 044, a importação da ficha disponível, os campos permitidos, o filtro de consentimento e a reversão. O cenário isolado em PostgreSQL cobriu duas fichas concluídas, recusa, reinício, região corporal, prescrição repetida e exclusão de campos estranhos. Uma nova ficha não destrói o histórico.
- C2. Revisei as consultas sob vínculo ativo e a seleção de aluno. O cenário exerceu aluno titular, outro aluno, treinador responsável e não responsável, recepção, administrador e outro espaço, paginação e erro de filtro com verificação de contrato.
- C3. Comparei os registros no Chromium a 390 e 1440 px. As duas avaliações de ensaio de 70 kg e 72,5 kg produziram variação de 2,5 kg. O acesso pela carteira carrega o nome real após autorização, com troca de aluno disponível. A validação do cache oculta respostas em erro ou revalidação.
- Repeti gofmt -l internal/historico e go test -count=1 ./internal/historico em backend. Na raiz, node --check backend/qa/cenarios/historico.mjs, node --experimental-transform-types --test qa/painel/historico.test.mjs (4 testes), ESLint e Prettier passaram nos TS/TSX do escopo. Versão conferida, diff e arquivos novos revisados, sem edições no índice.
- Nos arquivos do coordenador, testei também central, auditoria e registro dos módulos, os 13 testes de carteira e dashboard, sincronização dos tipos e o cenário da central com PostgreSQL descartável. O relatório de maio preservou o recebimento das 02h59 UTC e levou o estorno das 03h00 para junho no fuso local. O consolidado foi bloqueado após revogar o acesso a uma das unidades. A navegação em 360 px usa seletor de seção. A trilha por requisição não é uma cópia das versões dos dados. Os critérios estão em backend/qa/CENTRAL.md.
