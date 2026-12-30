# ENTREGA
Versão 5bd326da507636df

## Resultado
- C1 · Cadastro e edição validam a imagem própria na transação, com FK composta e índice na migração 033. Ausência preserva, null remove e papéis sem gestão ou recepção recebem fotoId omitido. Teste Go de entrada e cenários QA cobrem os casos.
- C2 · Limpeza preserva referências em alunos. Links temporários respeitam vínculo ativo e papéis de gestão/recepção, mantendo acesso preexistente do autor. QA cobre troca de papel, isolamento, limpeza e usos anteriores.
- C3 · Contrato, OpenAPI e tipos regenerados. Teste de contrato cobre foto opcional, nula e inválida.

## Verificações
- backend/ · gofmt -l internal/cadastro internal/arquivos · sem saída
- backend/ · go test -count=1 ./internal/cadastro ./internal/arquivos · passou
- backend/ · node --test api/verificar.test.mjs api/contrato.test.mjs · passou; novo teste de foto executado separadamente e passou
- backend/ · npm --prefix clientes test · passou
- backend/ · node api/gerar.mjs --check e node --check qa/cenarios/arquivos.mjs · passaram

## Devolução e limites
- Cenários PostgreSQL dependem da integração Docker pelo Codex. Não executados nesta entrega.
- Migração 033 exige conferir eventuais referências fixas à versão 032 na integração.
