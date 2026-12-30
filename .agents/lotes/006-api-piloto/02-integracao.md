# INTEGRADA
Versão 016/02/b1bcffbc5128694b 017/01/66dc5fd0f3f23a04 018/02/e83cdf8c4501f407

I01 corrigido. A restrição de períodos é removida antes das colunas dependentes. Conferi o SQL alterado e repeti a integração completa com os demais arquivos aprovados preservados.

- Em cópia isolada do backend com os contratos regenerados pelas partes e a composição de acesso feita pelo coordenador, passaram os testes de tipos, a formatação, `go vet ./...`, `go test -count=1 ./...` e `node qa/testar.mjs`. As 11 migrações foram aplicadas, desfeitas e reaplicadas em 23 tabelas. A suíte conferiu 58 operações com OpenAPI. Cobriu também disputa de pagamento, última vaga, presença, cancelamentos, horários compartilhados, consultas privadas da equipe e inativação. A composição bloqueia emissão e aceite de convites de treinador inativo e acesso sem nenhum papel.
- Em banco descartável adicional passaram as execuções concorrentes do CLI, reexecução, preservação dos dados, divergência de checksum e falha transacional. Em paralelo repeti a CI rápida no diretório principal com a conferência do contrato recompilado na cópia. Passaram módulos Go, build, 11 testes da API, tipos, 3 testes de CI e 7 do controlador.
- Na raiz passaram `yarn tsc --noEmit` e o diff do frontend contra HEAD sem mudanças. A integração não comprova ainda as interfaces dos dois clientes. A publicação local dos gerados e da composição de acesso e a nova execução nos arquivos definitivos seguem este parecer.
