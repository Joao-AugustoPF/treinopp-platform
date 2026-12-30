# ENTREGA
Versão 99777c26d5d71654

## Resultado
- C1 · `backend/qa/banco.mjs` confere projeto, banco e usuário antes de copiar. O fluxo binário usa `pg_dump` customizado e `pg_restore --exit-on-error` em banco novo de nome fixo no mesmo contêiner. A limpeza do projeto permanece em `withDatabase`.
- C2 · `backend/qa/recuperacao.mjs` cria academias, vínculo de aluno, exercícios, plano e arquivo privado por HTTP. Após a cópia, altera a origem e verifica identidade, isolamento, contagens, plano, bytes do arquivo e escrita independente na API restaurada.
- C3 · O comando apresenta resumo sem dados do ensaio e retorna falha com mensagem sanitizada. `backend/qa/recuperacao.test.mjs` cobre a recusa de origem inválida e a saída de erro sem o argumento recebido.

## Verificações
- `backend/` · `node --check qa/banco.mjs`, `node --check qa/recuperacao.mjs` e `node --check qa/recuperacao.test.mjs` · passaram.
- `backend/` · `node --test qa/recuperacao.test.mjs` · 2 passaram, 0 falharam.
- raiz · `node .agents/fluxo.mjs conferir 041` · versão acima, três arquivos no escopo.

## Devolução e limites
- A integração com PostgreSQL, Docker e API será executada pelo coordenador. Não foi executada nesta entrega.
