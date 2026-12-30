# ENTREGA
Versão cda4a24cb7d929d2

## Resultado
- R03 · O cenário define o nome social do administrador antes de publicar. A exclusão usa DELETE na rota da publicação e espera 204, conforme o handler. As associações reversas esperam 404.

## Verificações
- backend/ · node --check qa/cenarios/arquivos.mjs · passou
- Inspeção de internal/social/comunidade.go · DELETE /comunidade/publicacoes/{publicacaoId} retorna 204.

## Devolução e limites
- A execução PostgreSQL fica com o Codex.
