# APROVADA
Versão 4fd4bc971d3d9d86

- I01 resolvido. Reproduzi a diferença entre go mod tidy -diff na pasta atual e no Git exportado. Os dois manifestos ficaram com CRLF na primeira exportação. Na raiz, git check-attr eol -- backend/go.mod backend/go.sum confirma LF. O novo teste exporta os dois arquivos com core.autocrlf=true e compara os bytes com um controle CRLF.
- R01 continua resolvido. Repetidos git check-ignore --no-index nos dois projetos, git diff --check no escopo e node --test qa/git.test.mjs, dois testes aprovados. Conferidas as alterações preparadas e a revisão da cópia de trabalho. Repetir a instalação e a conferência das cópias limpas na integração.
