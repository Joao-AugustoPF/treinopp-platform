# APROVADA
Versão 99777c26d5d71654

Revisei o cenário HTTP e o ciclo do banco. A cópia usa o contêiner com projeto aleatório conferido e banco de destino novo. A restauração falha em erro, preserva o binário e testa acesso cruzado, vínculo, valor do plano, bytes de mídia e escritas independentes. O comando não aceita alvos externos.

Executei `node --check` nos dois módulos e `node --test qa/recuperacao.test.mjs qa/carga.test.mjs` em `backend/`. Os dois casos de recuperação passaram. Verificação real com PostgreSQL no fechamento do lote.
