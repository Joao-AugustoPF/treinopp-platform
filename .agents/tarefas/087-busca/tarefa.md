# 087-busca · Busca de páginas e estados de erro do painel

- C1 · Corrija a busca do cabeçalho. Uma palavra de 100 letras em uma consulta sem resultados faz o interior do diálogo saltar de 256 px para 1656 px a 320 px. Trate texto longo e altura pequena sem ocultar conteúdo. Organize o estado vazio, rótulo e fechamento visível para toque e teclado. Preserve atalhos de abrir e fechar, itens, acesso por função, links e foco.
- C2 · A tela 404 ainda está em inglês. Adapte as telas do módulo de erros (403, 404 e 500) a português natural com título semântico, ação de retorno ao painel e ilustrações e animações Minimal.cc originais, sem trocar rotas nem criar telas novas. Cabeçalho acessível a 320 px com marca original e privacidade. Melhore também a mensagem real de acesso negado no painel interno com link seguro para o início. Não altere nenhuma condição do RoleBasedGuard, credenciais ou redirecionamentos. Evite duplicação de navegação ou camadas. Sem expor detalhes de erros, criar novos usos ou adicionar informação técnica.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/navegacao.test.mjs qa/painel/identidade.test.mjs qa/painel/preferencias.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
