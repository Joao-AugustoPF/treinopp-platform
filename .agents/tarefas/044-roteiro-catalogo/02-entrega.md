# ENTREGA
Versão 8f908305b8d2f1ac

## Resultado
- R01 · O filtro volta a Todas antes da busca bilíngue. O teste no app exige aluno fictício com treino já atribuído. O comando de reprodução usa a suíte postgres e o termo arquivamento.

## Verificações
- Raiz · `node .agents/fluxo.mjs pedido 044` · rodada de correção indicada.
- Raiz · `node .agents/fluxo.mjs conferir 044` · versão 8f908305b8d2f1ac, escopo HOMOLOGACAO.md.
- Raiz · `git diff -- HOMOLOGACAO.md` e `git diff --cached -- HOMOLOGACAO.md` · sem saída, arquivo não rastreado. Conferi diretamente a seção alterada e a suíte em `backend/ci/verificar.mjs`.

## Devolução e limites
- R01 corrigido no roteiro. Suíte com banco permanece para integração, sem iniciar serviços.
