# CORRIGIR
Versão 086/01/10c5e358592ab380 087/01/fbed17a55674908b 088/01/f99f4148795987fa
Reabrir 087 088

## Impedimentos
- I01 · 088 · C2 · aMarcas/login-escuro-320.png mostra links Criar uma conta e Esqueceu sua senha? em azul principal quase invisível no fundo escuro. No AuthSplitLayout, estilize apenas os links de texto MUI do formulário em modo escuro com primary.light ou primary.lighter e foco visível, mantendo o tema claro, a marca, a ação principal e customizações via slots. Verificar contraste mínimo de 4,5 para 1 nos links.
- I02 · 087 · C1 · aEntrada/buscar-320.png mostra uma área de resultados de 400px com apenas uma opção e 330px de vazio. Substitua altura fixa por altura conforme conteúdo limitada a 400 px com rolagem. Não repita uma sequência imensa de caracteres sem sentido no estado vazio, prefira uma orientação breve para tentar outro nome. Mantenha o texto editável integralmente no campo, role e atalhos. Verifique também o contraste dos resultados no modo escuro.
## Conferência
Na raiz passaram npm run test (171/171), npm run typecheck, npm run icones:check, npm run lint, npm run fm:check e npm run build, bem como node --test .agents/fluxo.test.mjs (8/8). Em backend/ passaram node --experimental-strip-types qa/navegador/produto.mjs, além dos roteiros aEntrada e aMarcas em Chromium com dados isolados. A busca não estoura mais, as páginas ausentes e a autorização funcionaram, houve retorno por teclado e a identificação está correta. Os defeitos visuais foram encontrados na inspeção das capturas.
