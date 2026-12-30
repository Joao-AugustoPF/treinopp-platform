# ENTREGA
Versão cc46e24ce579ad71

## Resultado
- R01 · O fuso vem de GET da academia. Datas iniciais, competência, comparação de vigência e horários de baixas usam esse fuso. O formulário mantém a entrada ao recuperar foco. A lista mostra vencimento e o histórico exibe motivo e responsável quando disponíveis.
- R02 · A grade aplica a direção escolhida antes de paginar. Situação não oferece ordenação ou filtro. A mudança do filtro de duração volta à primeira página.
- R03 · O histórico consulta apenas quando expandido. Atualizar e recuperar foco revalidam os dados e históricos abertos. O link de checkout é associado à mensalidade e removido quando ela deixa de estar aberta. A invalidação de alunos usa a academia na posição correta e alterações de planos atualizam também o cache de planos ativos.
- R04 · O conteúdo exportado `AlunoFinanceiro` mantém o ponto de encontro. Formulário, listas, histórico e acesso à API foram separados. As operações financeiras têm funções tipadas específicas.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/financeiro.test.mjs` · 8 passaram, incluindo virada do mês em São Paulo e Rio Branco, ordenação e paginação, checkout após baixa e chaves de cache.
- Raiz · Prettier e ESLint nos TS/TSX alterados de 026 · passaram.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/026.tsbuildinfo` · passou.
- Raiz · `git diff --check` e `git diff --cached --check` no escopo · sem erros.

## Limites
- Verificação visual e fluxo com o provedor local permanecem para a integração do coordenador. Nenhum servidor foi iniciado.
