# APROVADA
Versão 2616cdaf5fec68d2

## Conferência

- R01 corrigido no código. A primeira consulta bloqueia a interface, a revalidação mantém a árvore de componentes, falhas transitórias preservam a sessão com aviso e 401 ou 403 encerram o acesso. Trocar usuário, academia, papel ou vínculo reinicia o cache. Verifiquei a atualização de conta e o uso do estado após revogação.
- C1 a C3 · Reli sessão, proteção de rotas, estrutura do tema, projeção do perfil, menus, diálogo de convites e criação de academia, testes e diffs. Na raiz passaram 10 testes de sessão, Prettier e ESLint dos arquivos do escopo. O tsc só aponta os três usos antigos de treinadores já assumidos na composição.
- O teste no navegador deve validar o retorno de foco e os dois tamanhos do seletor. Os consumidores antigos serão adaptados no ensaio, sem expor tokens.
