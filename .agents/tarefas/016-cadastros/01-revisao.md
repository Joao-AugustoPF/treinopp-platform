# CORRIGIR
Versão 08a9d933f3f10347

## Impedimentos

- R01 · P1 · C3 · `internal/catalogo/listas.go` em `dadosPrivados`. O novo cadastro adiciona CPF, nascimento e endereço residencial. A condição inclui todo treinador da academia, então um treinador recebe documentos e endereço de outros instrutores ao listar a equipe ou abrir o detalhe. O fluxo de aulas requer apenas identificação profissional. Separe os contatos profissionais do cadastro privado e limite CPF, endereço e nascimento ao próprio titular ou ao admin. Mantenha a restrição já implementada para alunos. Inclua testes reais de lista e detalhe usando `teacher` contra o novo cadastro e um teste de acesso do admin.

## Conferência

- C1 e C2 · Conferi criação, validação e consulta de cadastro, convites e chaves compostas. O teste adicional em overlay recusou limite de reservas acima do inteiro SQL, número de endereço de 21 caracteres e NUL, aceitando o limite válido. C4 · Os dois diffs, os arquivos novos e o contrato foram examinados. Em `backend/`, `gofmt -l`, `go vet` e `go test -count=1` em cadastro e catalogo passaram, assim como a leitura do JSON e `node --check qa/cenarios/cadastro.mjs`.
- A dependência da checagem de status no arquivo de equipe será incorporada pelo coordenador na composição. Preserve no cenário a resposta 409 para a tentativa de convidar treinador inativo.
