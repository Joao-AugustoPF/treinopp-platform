# CORRIGIR
Versão 074/02/8b73f440db1fc357 075/01/3bbe5381b2643cbf 076/03/cda4a24cb7d929d2
Reabrir 074 075

## Impedimentos observados no Chromium
- I01 · 074 · Novo Aluno cria o mesmo id duas vezes em DialogTitle e span. O nome acessível vira “Novo Aluno Fechar”. Separar o botão do título e garantir o nome exato. Melhorar o aproveitamento do espaço na foto e nas linhas do formulário e corrigir “1 alunos”. Em Acompanhamento, reduzir o bloco de explicações, separar o total da borda e manter o estado vazio legível já na primeira tela de 390 px.
- I02 · 075 · Nome e especialidade saem colados, por exemplo “Lara RochaPilates, Funcional”, inclusive em 390 px. Separar as informações e alinhar status, botões e filtro. Na caixa de atendimento reduzir as repetições e o espaço acima do histórico, corrigir estados vazios redundantes e facilitar alcançar as mensagens mais recentes e as ações de resposta.

## Evidências
Na raiz, testes 164/164, tipos, build, formatação, lint e ícones verdes. Em backend, Go, OpenAPI, tipos, contrato e PostgreSQL isolado passaram. No Chromium, produto, atendimento, troca de academia, indicadores, paginação, disponibilidade, filtros e cadastro do treinador funcionaram. O cenário de aluno reproduziu o id duplicado. Foi possível verificar a continuidade com clique, incluindo falhas de envio, nova tentativa, foto por upload, captura simulada, atualização e remoção. Repetir com teclado após correção. Registros a26ficha, aa26equipe, aa26caixa, ab26foto e ab26visual em cadastros, com dados de ensaio.
