# ENTREGA
Versão a405754355c22186

## Resultado
- R01 · O GET de respostas rápidas referencia ColecaoRespostasRapidas em components.schemas. A coleção mantém o formato de lista e resolve o schema dos itens na base do contrato.

## Verificações
- backend/ · createContractCheck().verify('GET','/academias/1/whatsapp/respostas-rapidas',undefined,{status:200,body:[]}) · falhou antes com MissingRefError e passou após a correção.
- backend/ · gofmt -l nos três arquivos Go próprios · sem saída.
- backend/ · go vet ./internal/whatsapp e go test -count=1 ./internal/whatsapp · aprovados.
- backend/ · go test -count=3 ./internal/whatsapp -run Resposta · aprovado.
- backend/ · node --check qa/cenarios/respostas.mjs e JSON.parse de api/partes/respostas.json · aprovados.
- raiz · git diff --check e git diff --cached --stat no escopo · sem saída.

## Devolução e limites
- R01 · O array inline perdia a base de resolução do $ref aninhado. A referência na raiz do schema nomeado preserva a resolução. A integração PostgreSQL permanece com o Codex.
