# CORRIGIR
Versão 095/02/0084fbfcbc744367 096/02/c3dc7f0c29b52ca4 097/01/07b2d1cab54c6dd3
Reabrir 095

- I01 · 095 · C2/C3 · Em backend, go mod tidy -diff retornou zero na pasta de trabalho, mas node ci/verificar.mjs rapido falhou nesse passo na cópia limpa via git checkout-index. Com core.autocrlf=true o arquivo go.sum foi exportado com CRLF e o Go mostrou diferença nas 40 linhas. go.mod também mudou de LF para CRLF. A comparação normalizada confirma a mesma informação. Fixar LF nos dois manifestos Go na raiz via .gitattributes e comprovar por teste com checkout temporário e autocrlf habilitado, sem mudar o conteúdo nem as dependências.
- Os índices não continham segredos identificados. O app passou em git diff --cached --check. Os avisos de espaço em branco da raiz estão em arquivos anteriores à estabilização, preservados, incluindo migrações com checksum. As instalações congeladas funcionaram e o painel e o app passaram nos 197 e 11 testes iniciais. Repetir a integração completa após a correção. O Codex é o único responsável pelos índices e pelos dois commits locais aprovados pelo usuário após testes.
