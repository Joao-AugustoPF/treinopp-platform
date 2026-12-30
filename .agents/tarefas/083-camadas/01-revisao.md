# CORRIGIR
Versão 76f78febbbb29626

## Impedimentos
- R01 · P1 · C1 · src/layouts/components/account-drawer.tsx removeu zIndex do botão absoluto de Fechar conta antes do Scrollbar que também é posicionado. Restaure a proteção local do botão para que o Scrollbar não intercepte cliques. Em nav-mobile alinhe fechar e logo em uma linha, mantendo topArea customizado e sem criar uma faixa vazia.
- R02 · P2 · C1 · src/theme/core/components/drawer.tsx sobrescreve o fundo do tema com rgba preto. O Minimal já define a cor no backdrop.tsx, preserve-a, somente acrescente o filtro e a camada superior. Confirme que filtros e janela de exercício têm o mesmo fundo.
- R03 · P2 · C3 · Em provider-views.tsx o espaçamento original do FormHead se soma ao gap e deixa um buraco antes do botão em celular. Use cabeçalho com espaçamento único, ação primária e atalhos de cadastro e senha com hierarquia e espaçamento de toque coerentes. Não mude fluxo ou URLs. No retorno financeiro basta Button com href direto sem componente Link MUI intermediário. Em privacidade, garanta cabeçalhos de seção h2 sob h1 em vez de pular para h5. Preserve todo texto legal.
## Conferência
Na raiz passaram 41 testes, ESLint --max-warnings 0, Prettier --check, git diff --check e tsc --noEmit. Validação no navegador na integração.
