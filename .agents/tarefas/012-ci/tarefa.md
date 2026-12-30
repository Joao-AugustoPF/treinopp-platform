# 012 · Verificações contínuas da API

Leia o [acordo comum](../../lotes/004-preparacao-clientes/integracao.md). Escopo exclusivo de escrita em `.github/workflows/treinopp-api.yml`, `backend/ci/`.

- C1 · Criar workflow em pull request e execução manual, com leitura mínima, sem segredos, deploy ou serviços externos de produto. Separar verificações rápidas do ensaio com Docker local. Fixar versões de ferramentas e ações e evitar cache de credenciais.
- C2 · Rodar formatação, consistência dos módulos, vet, testes, build Go, contrato OpenAPI, testes do contrato, suíte HTTP com PostgreSQL, pacote de tipos e controle dos agentes. Instalar dependências npm apenas nos pacotes do backend. Evitar execução com privilégios do repositório em código de forks.
- C3 · Fornecer roteiro local e testes da configuração. Mostrar que uma verificação falha interrompe o roteiro em uma cópia temporária. Validar o YAML e os comandos existentes localmente. A execução com a 010 cabe à integração.
- C4 · Documentar pré-requisitos, limpeza de recursos e como interpretar erros. Separar evidência local da execução futura no GitHub.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 012`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
