# APROVADA
Versão 362238e241bc92a1

## Conferência
- C1 · Li o arquivo novo e conferi os diffs. Verifiquei ciclo de vida da sessão, origem isolada e compatibilidade com a resposta de /me. A abertura da sugestão é testada antes da gravação, o POST 201 é aguardado e a contagem usada no botão é lida da API. A marca precisa manter o símbolo e perder apenas o texto compacto. A fonte é verificada tanto nos estilos quanto na carga real.
- C2 · Há esperas por elementos, eventos e respostas em vez de intervalos fixos. A entrada de dados usa comPainel e PostgreSQL descartável. Na raiz `node --check backend/qa/navegador/treinos.mjs` e `node node_modules/prettier/bin/prettier.cjs --check backend/qa/navegador/treinos.mjs` passaram. A execução no Chromium faz parte da integração.
