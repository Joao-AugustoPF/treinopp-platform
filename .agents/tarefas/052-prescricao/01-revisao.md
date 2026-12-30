# APROVADA
Versão 2f944671baf0d7c7

- C1 a C3 · Li os quatro arquivos novos e conferi os diffs e o índice na raiz. Conferi autorização por vínculo, cadastro e aluno, consulta do catálogo, entrada sem texto pessoal, seleção diversa e validação do identificador contra os candidatos. Exercícios duplicados, JSON ambíguo e carga sugerida são recusados. O handler não grava treino. O cenário cobre a edição e a publicação separadas.
- Em `backend` executei `gofmt -l ./internal/treinos`, `go vet ./internal/treinos`, `go test -count=1 ./internal/treinos` e `go test -count=3 ./internal/treinos -run TreinoIA`. Todos passaram. JSON.parse de api/partes/prescricao-ia.json e node --check qa/cenarios/prescricao-ia.mjs passaram.
- O catálogo em PostgreSQL, a cota compartilhada e os dois provedores simulados serão exercitados na integração.
