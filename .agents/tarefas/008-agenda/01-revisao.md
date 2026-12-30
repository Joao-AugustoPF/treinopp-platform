# APROVADA
Versão 76c641c3304bc819

- C1 a C4 · Conferi rotas, datas, papéis, associação entre aluno e conta, controle de capacidade, resposta ao reenvio e presença. O banco restringe a reserva ativa, escopo da chave e presença. Reserva, cancelamento e presença bloqueiam a aula antes de alterar a ocupação. A lista da grade não expõe nomes de alunos.
- `go test -overlay` independente confirmou a recusa de intervalo sem duração expresso em fusos diferentes, de instantes fora dos anos representáveis em UTC e de duas chaves no mesmo pedido. Uma chave de 128 caracteres foi aceita.
- Raiz · `pedido 008`, `conferir 008`, inspeção de arquivos novos, diffs e painel. Em `backend/` passaram `gofmt -l internal/agenda`, `go vet ./internal/agenda` e `go test -count=1 -v ./internal/agenda`. A concorrência no banco será verificada em conjunto.
