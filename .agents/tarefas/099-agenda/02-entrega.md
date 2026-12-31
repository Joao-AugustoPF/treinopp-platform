# ENTREGA
Versão 09c646d653ee62e3

## Resultado
- R01 · O cancelamento da série obtém um único instante do banco após o bloqueio e usa o mesmo corte nas três atualizações. O cenário SQL/HTTP inclui uma série mista e verifica aula, reserva e fila das ocorrências passada e futura.
- R02 · A central oferece Nova aula ao OWNER quando a agenda está vazia, abre o formulário existente e revalida ao fechar. A entrada na fila exige aula futura, ativa e cheia. A ocupação tem nome acessível e a falha da fila informa indisponibilidade. Os testes do painel cobrem papéis, datas e estados.

## Verificações
- raiz · `gofmt -l backend/internal/agenda/central.go backend/internal/agenda/central_test.go backend/internal/agenda/espera.go backend/internal/agenda/http.go backend/internal/agenda/repositorio.go` · nenhuma saída.
- backend · `go test -count=1 ./internal/agenda` · passou.
- raiz · `node --check backend/qa/cenarios/agenda-central.mjs` · passou.
- raiz · `node --experimental-transform-types --test qa/painel/agenda-central.test.mjs` · 4 testes passaram, com avisos experimentais do Node.
- raiz · ESLint e Prettier nos oito arquivos TS/TSX alterados ou criados · passaram.

## Devolução e limites
- A execução SQL/HTTP do novo cenário misto e a comparação visual em desktop e celular ficam para a integração coordenada com PostgreSQL e navegador.
