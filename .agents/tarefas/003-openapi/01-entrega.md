# ENTREGA
Versão 59930369b3df5236

## Resultado
- C1 · api/openapi.yaml descreve GET público, JSON com status ok, 405 e Allow.
- C2 · api/README.md documenta o padrão proposto de erros de negócio.
- C3 · api/verificar.mjs lê o schema do contrato e verifica GET, POST e rota desconhecida com limite de cinco segundos por requisição.
- C4 · api/verificar.test.mjs usa portas livres e cobre resposta compatível, incompatível e URL inválida.

## Verificações
- backend/ · `npx --yes @redocly/cli@1.34.5 lint api/openapi.yaml` · saída 0, contrato válido, aviso de licença ausente.
- backend/ · `node --test api/verificar.test.mjs` · saída 0, 3 testes aprovados. Servidores encerrados em finally e processo de testes finalizado.
- backend/ · `node api/verificar.mjs http://example.com` · saída 1 esperada, endereço externo rejeitado.

## Devolução e limites
- A verificação com o servidor Go cabe à integração do lote. O verificador suporta os tipos e palavras-chave usados no schema atual.
