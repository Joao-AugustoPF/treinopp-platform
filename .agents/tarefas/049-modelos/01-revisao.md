# APROVADA
Versão 3775af082dacf47d

C1 a C4 conferidos no código, migração reversível, consumidores de QA e contrato. A geração separa instrução e entrada, rejeita recusas e saída parcial dos dois provedores, mantém a liberação por espaço e reserva cota antes da requisição. Os testes de transporte não persistem conversas.

Em backend/ passaram gofmt -l, go vet e go test -count=1 ./internal/ia, nova execução tripla de TestProtocolos, TestErroHTTP e TestPolitica, node --check qa/ia.mjs e qa/cenarios/ia.mjs e leitura JSON de api/partes/ia.json. O servidor de ensaio recusou uma requisição sem credenciais com 400 sem consumir a fila. Revisei arquivos novos e diffs do escopo. A concorrência em PostgreSQL e as chamadas autenticadas ficam no ensaio conjunto.
