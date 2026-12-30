# ENTREGA
Versão 778ded836f4b4d27

## Resultado
- C1 · Migração 018 persiste e protege o tipo; criação de personal registra titular, vínculo e papéis na transação, com catálogo. GET, criação e /me retornam tipo; PUT rejeita conversão. Validação em personal_test.go e cenário personal.mjs.
- C2 · Cadastro consulta titular ativo e vínculo com papel treinador sob bloqueio; sem titular ativo deixa responsável vazio. Preserva a escolha explícita validada na academia. PUT não atribui automaticamente.
- C3 · Cenário cobre /me dos dois tipos, titular, catálogo de 708, aluno, equipe, PUT, inativação, entradas inválidas e isolamento. Execução HTTP fica na integração do Codex.

## Verificações
- backend/ · gofmt nos arquivos Go próprios · concluído.
- backend/ · go vet ./internal/acesso ./internal/cadastro · passou.
- backend/ · go test -count=1 ./internal/acesso ./internal/cadastro · cadastro passou; acesso falhou porque o mock compartilhado ainda devolve cinco colunas.
- backend/ · go vet e go test -count=1 de ./internal/acesso com -overlay=C:/Users/joaoa/AppData/Local/treinopp-tools/treinopp-016-identidade/overlay.json · passaram com o mock atualizado pelo coordenador.
- backend/ · go test -count=1 ./internal/cadastro · passou.
- backend/ · node --check qa/cenarios/personal.mjs e parse JSON de api/partes/{acesso,cadastro}.json · passaram.
- raiz · git diff e git diff --cached --stat; leitura dos arquivos novos · arquivos do escopo são novos e não aparecem no diff comum.

## Devolução e limites
- O coordenador precisa incorporar a atualização do mock de acesso sob sua responsabilidade antes da integração. Cenário HTTP e migrações aguardam PostgreSQL isolado na integração.
