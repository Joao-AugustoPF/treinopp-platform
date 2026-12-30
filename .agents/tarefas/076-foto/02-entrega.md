# ENTREGA
Versão c6453d22d4a75905

## Resultado
- R01 · A consulta de links prioriza o vínculo da ficha e exige administração ou recepção com vínculo ativo, inclusive quando o solicitante enviou a foto. O cenário troca o papel do autor e espera 404.
- R02 · A consulta ignora os demais vínculos quando existe ficha. As validações separam foto da ficha e mídia social. A migração serializa referências concorrentes e impede associações entre ficha e perfis/publicações. QA cobre listagem, dupla referência legada, associação nas duas ordens e usos comuns.

## Verificações
- backend/ · gofmt -l internal/cadastro internal/arquivos · sem saída
- backend/ · go test -count=1 ./internal/cadastro ./internal/arquivos · passou
- backend/ · node --test api/verificar.test.mjs api/contrato.test.mjs · 13 passaram
- backend/ · node api/gerar.mjs --check, node --check qa/cenarios/arquivos.mjs e npm --prefix clientes test · passaram

## Devolução e limites
- R01/R02 · Cenários PostgreSQL adicionados para a integração do Codex. Não executei Docker nesta rodada.
