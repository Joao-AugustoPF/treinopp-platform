# ENTREGA
Versão a17d33d4f6f9cbe6

## Resultado
- C1 · Mantidos os fluxos de estoque, venda e estorno. A busca conta caracteres Unicode, com regressão em loja_test.go.
- C2 · Seletores usam treinadores ativos cadastrados e vendedores com vínculo ativo. Percentuais nulos bloqueiam atribuição. Filtros com datas inválidas ocultam resultados anteriores.
- C3 · Formulários usam grade responsiva e seções compartilhadas. Estados têm rótulos visuais. A escolha de origem usa paginação e carrega apenas vendas ou pagamentos conforme a seleção.

## Verificações
- backend/ · gofmt -l internal/loja · sem saída.
- backend/ · go test -count=1 ./internal/loja · passou.
- backend/ · node --check qa/cenarios/loja.mjs · passou.
- raiz · node --experimental-transform-types --test qa/painel/loja.test.mjs · 5 testes passaram, com avisos experimentais do Node.
- raiz · ESLint e Prettier dos arquivos próprios · passaram.
- raiz · tsc --noEmit --incremental false · passou.

## Devolução e limites
- R01 · O seletor de treinadores agora consulta /treinadores e inclui cadastros ativos sem conta. O teste de painel cobre esse caso e restringe vendedores aos papéis da equipe.
- R02 · O estorno exige motivo válido antes da confirmação. A atribuição exige percentual positivo e os filtros impedem exibição de resultados com datas inválidas. O teste de painel cobre percentuais e períodos. A busca Go conta caracteres Unicode, com teste de limite.
- R03 · A origem usa endpoints paginados e a interface compartilha seções, grade e rótulos de status. A revalidação usa o mutate do provedor SWR ativo. O Codex confere os fluxos visuais e a atualização após salvar.
