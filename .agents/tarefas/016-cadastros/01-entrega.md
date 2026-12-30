# ENTREGA
Versão 08a9d933f3f10347

## Resultado

- C1 · Criação, consulta e atualização de academia incluem contato, endereço e coordenadas. Validação e coordenadas cobertas em `campos_test.go` e no cenário `cadastro.mjs`.
- C2 · Alunos têm consulta individual, edição, inativação, filtros e campos adicionais. O titular e a equipe têm acesso ao detalhe, com CPF e endereço ocultos para treinador. Inativação e bloqueio revogam convites pendentes. Validações e rotas cobertas em `campos_test.go`, com fluxo e isolamento no cenário.
- C3 · Treinadores têm perfil, consulta, filtros, edição e inativação. A inativação remove somente o papel treinador, revoga convites e permite reativação com o vínculo anterior ativo. Exercícios têm consulta, edição e arquivamento. Testes em `perfil_test.go` e no cenário.
- C4 · Contrato atualizado em `cadastro.json` e cenário HTTP cobre os novos caminhos e rejeições. Campos e consultas comunicados ao coordenador.

## Verificações

- `backend/` · `gofmt -l internal/cadastro internal/catalogo` · sem saída.
- `backend/` · `go vet ./internal/cadastro ./internal/catalogo` · aprovado.
- `backend/` · `go test -count=1 ./internal/cadastro ./internal/catalogo` · aprovado nos dois pacotes.
- `backend/` · leitura de `api/partes/cadastro.json` com `JSON.parse` · JSON válido.
- `backend/` · `node --check qa/cenarios/cadastro.mjs` · aprovado.
- Raiz · `node .agents/fluxo.mjs conferir 016` · versão acima.

## Devolução e limites

- Integração PostgreSQL e validação HTTP pelo contrato ficam com o coordenador. Não foram executadas nesta entrega.
- A validação de convites de treinador em `acesso/equipe.go` depende da atualização informada ao coordenador.
- Alunos inativos mantêm o vínculo anterior para histórico. Convites são revogados e novas emissões são recusadas.
