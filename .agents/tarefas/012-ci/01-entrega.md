# ENTREGA
Versão 2fb24dcb06effeeb

## Resultado
- C1 · Workflow de PR e execução manual com leitura mínima, ações fixadas por SHA, versões fixas, sem credenciais persistidas. Trabalhos rápido e PostgreSQL separados. Teste de configuração valida estrutura e permissões.
- C2 · `backend/ci/verificar.mjs` executa verificações Go, contrato, tipos e testes do controle dos agentes. O modo PostgreSQL executa o ensaio HTTP local. Instalações npm ficam nos pacotes do backend.
- C3 · Teste copia o roteiro para pasta temporária e comprova interrupção após saída 7, sem executar a etapa seguinte. YAML validado com parser.
- C4 · `backend/ci/README.md` descreve pré-requisitos, recursos temporários e diagnóstico.

## Verificações
- `backend/ci/` · `npm ci --ignore-scripts --no-audit --no-fund` e `node --test configuracao.test.mjs` · instalação e 3 testes aprovados.
- `backend/` · `gofmt -l cmd internal` sem saída, `go mod verify` módulos verificados, `go mod tidy -diff` sem diferenças.
- `backend/` · `node --test api/verificar.test.mjs api/contrato.test.mjs` · 11 testes aprovados.
- raiz · `node --test .agents/fluxo.test.mjs` · 7 testes aprovados.
- raiz · `node .agents/fluxo.mjs conferir 012` · versão acima, arquivos dentro do escopo.

## Devolução e limites
- O roteiro completo e o ensaio PostgreSQL aguardam a integração com 010 e 011 pelo Codex. O workflow não foi executado no GitHub.
- O controle dos agentes usa seus testes na CI. A consulta de estado do lote exige uma base local ignorada pelo Git e permanece local.
