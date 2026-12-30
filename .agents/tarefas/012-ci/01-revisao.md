# CORRIGIR
Versão 2fb24dcb06effeeb

- R01 · P2 · C1 e C3 · `npm audit --json` em `backend/ci` reporta uma vulnerabilidade moderada no único pacote, `yaml@2.8.2`, ao interpretar coleções aninhadas. O YAML do fluxo é conteúdo do PR. Use uma versão fixa corrigida da mesma linha principal, atualize o lockfile e confira `npm ci --ignore-scripts`, `npm audit` e os três testes de configuração. A versão 2.9.1 está publicada.
- A instalação funcionou e passaram os três testes de CI, `gofmt -l`, `go mod verify`, `go mod tidy -diff`, os onze testes do contrato e os sete do fluxo. Revisei diffs, permissões, ações e roteiro, inclusive a prova de interrupção. Não disparar CI remota.
