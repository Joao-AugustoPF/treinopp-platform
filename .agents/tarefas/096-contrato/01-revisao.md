# CORRIGIR
Versão 4d507cfc1398dbe3

- R01 · P2 · C2 · Com um checkout temporário treinup-app e tipos divergentes, sincronizar.mjs --check falhou corretamente sem escrever, mas indicou executar somente gerar para o painel, o que mantém a falha do app. O novo teste só chama sincronizar em destinos inválidos. Fazer a mensagem orientar a sincronização do app e testar o comando real com deriva, sem escrita, correção e nova verificação positiva em checkout temporário. Evitar que a validação dependa de um processo filho quando for simples compartilhar a verificação. Manter os comandos existentes compatíveis e a CI independente do app real.

Conferidos todos os arquivos, hash e consumidor Expo. C1 e C3 passaram com duas verificações de geração, dois testes de clientes, 11 testes e tipos do app. Repetir na versão corrigida.
