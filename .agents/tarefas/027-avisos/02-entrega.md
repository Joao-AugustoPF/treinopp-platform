# ENTREGA
Versão d95e36f403c383e3

## Resultado
- R01 · A migração identifica cancelamento por aula com `cancelada_por_aula` e usa o sinal na seleção de eventos. O cenário HTTP reserva duas aulas futuras, cancela uma reserva individualmente e cancela as aulas pela equipe. Confere eventos positivos e negativos no SQL.
- R02 · Eventos da comunidade exigem publicação posterior ao seguimento. O cenário compara publicações antes e depois do seguimento e mantém a verificação de privacidade.
- R03 · `fila_qa_test.go` sob a tag `treinopp_qa` cria esquema exclusivo no banco descartável, usa transporte falso e cobre duas preparações, trabalhadores concorrentes, ticket, recibo, leitura, limpeza, preferência, transferência, revogação, baixa, tentativas e token inválido. O cenário fornece a conexão apenas no ambiente efêmero do processo. A geração do dispositivo também limita a fila aos avisos posteriores ao cadastro.

## Verificações
- `backend/` · `gofmt -w internal/avisos` · concluído.
- `backend/` · `go vet ./internal/avisos ./cmd/avisos ./cmd/api` e `go vet -tags treinopp_qa ./internal/avisos` · passaram.
- `backend/` · `go test -count=1 ./internal/avisos ./cmd/avisos ./cmd/api` · passou.
- `backend/` · `go test -tags treinopp_qa -run '^$' ./internal/avisos` · compilou, sem executar o ensaio PostgreSQL.
- `backend/` · `node --check qa/cenarios/avisos.mjs` e leitura JSON do contrato · passaram.
- Raiz · `node .agents/fluxo.mjs conferir 027` · versão acima.

## Devolução e limites
- R01 depende da atualização de cancelamento de aula em `internal/agenda/repositorio.go` pelo coordenador.
- R03 depende de `connection` disponibilizada pelo runner. O ensaio PostgreSQL e o cenário HTTP serão executados pelo coordenador no banco isolado. Não houve execução Docker ou envio externo.
