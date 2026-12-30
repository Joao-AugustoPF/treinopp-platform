# APROVADA
Versão 3a4e3741eb6798d1

- C1 · Conferi a configuração original e o diff. Apenas o destino de pg_isready mudou. Em backend, docker compose -p treinopp-098-revisao -f compose.yaml config --format json confirmou a conexão TCP para 127.0.0.1 com o usuário e o banco da configuração.
- C2 · Apliquei o teste novo à cópia descartável exportada antes da mudança. node --test ci/configuracao.test.mjs em backend falhou somente nesse caso com a configuração antiga. Passou em quatro casos com a correção. git diff --check no escopo passou. A integração validará inicialização real e limpeza.
