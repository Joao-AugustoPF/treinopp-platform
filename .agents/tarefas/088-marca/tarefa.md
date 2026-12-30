# 088-marca · Identidade do acesso público

- C1 · Em /auth/jwt/sign-up no desktop confirmei “Manage the job” e “Sistema de gerenciamento prisional.”, também em outras telas de acesso. Remova as referências de outro produto e cores inválidas. Cada página deve ter título e subtítulo naturais em português relativos a acessar o TreinOPP, cadastro ou recuperação. Evite repetição com o formulário em provider-views. Sem inventar funcionalidades nem modificar ações, sessão ou rotas. Não use texto em inglês nem promessas de segurança.
- C2 · Preserve a composição AuthSplitLayout original Minimal.cc e a ilustração local já existente. Ajuste o painel da marca ao azul claro da sidebar, cores nos modos claro e escuro e garanta contraste da logo TreinOPP sobre o fundo. Evite cortes no desenho e textos, espaço excessivo, preserve a área primária de login no celular. Remova o alerta oculto de demonstração no layout, mantenha os slots e a marca original, trate imagem decorativa com alt vazio. Não mude o componente de login nem arquivos externos à tarefa.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/identidade.test.mjs qa/painel/sessao.test.mjs qa/painel/preferencias.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
