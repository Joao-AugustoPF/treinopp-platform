# 083-camadas · Painéis temporários, filtros e telas públicas

- C1 · Todos os Drawers temporários devem cobrir a navegação e o header, com fundo escurecido e desfocado como o atual Painel de treino. Centralize no tema, somente variante temporary, use theme.zIndex.modal e remova os backdrop invisíveis e redundâncias locais. Mantenha visual, semântica, rolagem, foco, Esc, retorno de foco e confirmações do Painel. Não mexa na sidebar fixa nem sobreponha diálogos, popovers ou menus. Dialog nomeado no Paper de cada Drawer. Cabeçalho e controles visíveis a 320px, fecho identificável por teclado.
- C2 · Alinhe cabeçalho, botões e agrupamento dos filtros, menu da conta, notificações e aparência ao Minimal.cc. Preserve seleção, limpar, links, permissões e funções. Sem alterações gratuitas à navegação já aprovada.
- C3 · Ajuste visualmente as páginas públicas de acesso, cadastro e senha, retorno financeiro (hoje HTML cru), privacidade e exclusão de conta com o tema, boa hierarquia de leitura e ações claras. Preserve integralmente textos legais, links, estados, lógica de login, returnTo, segurança e a informação de que o retorno não confirma pagamento. Preserve Server Components quando possível e ícones existentes. Corrija o estouro atual comprovado da política de privacidade em 320 px (366 px de largura), com quebra de texto e sem ocultar conteúdo.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/identidade.test.mjs qa/painel/navegacao.test.mjs qa/painel/preferencias.test.mjs qa/painel/planos.test.mjs qa/painel/aulas.test.mjs qa/painel/alunos.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
