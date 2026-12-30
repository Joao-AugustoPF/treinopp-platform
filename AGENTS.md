# TreinOPP · Instruções para os agentes

Trabalhe em português do Brasil. **Só a API e o banco começam do zero. O frontend existente fica.** Preserve dashboard, tema, menu, rotas, componentes, comportamento e responsividade. O [diagnóstico](MELHORIAS.md) é referência de problemas. O plano do lote ativo distribui os arquivos entre as tarefas.

## Como começar

- Perguntas, planejamento e revisão avulsa seguem o pedido atual. Consultar a fila não autoriza implementar.
- Rode `node .agents/fluxo.mjs` na raiz para consultar o lote. Siga [Codex](.agents/codex.md) para coordenar e revisar ou [Luna](.agents/luna.md) para implementar. O [guia do fluxo](.agents/README.md) explica a retomada e o uso manual.
- Quando o usuário pedir o ciclo paralelo com `gpt-6-luna`, o Codex prepara uma única base antes da primeira edição. Distribua até três tarefas independentes ao mesmo tempo, cada uma para um subagente com contexto novo. Envie o pedido do ID correspondente, o acordo comum e os limites do usuário. Preserve o modelo escolhido. Se faltar capacidade, use menos vagas ou informe a limitação.
- **Um responsável por arquivo.** Cada Luna edita somente o escopo da sua ficha e a própria entrega. O plano é a fonte dos caminhos permitidos. Nenhum Luna edita critérios, pareceres, outras entregas ou arquivos compartilhados sem atribuição. Se precisar mudar a interface acordada, comunique ao coordenador.
- **Revisão em duas etapas.** O Codex repete as verificações de cada entrega, devolve defeitos ao responsável e acompanha as correções. Depois de todas as aprovações individuais, congele edições e execute a integração do lote. Uma falha conjunta reabre as tarefas responsáveis. Uma rodada individual aprovada nunca encerra o lote sozinha.
- Use o registro local para retomar, sem repetir etapas aprovadas que continuam válidas. Preserve o histórico. Nenhum agente faz commit, push, publicação, descarte de edições ou mudança em ambiente externo por conta própria.

## Qualidade que vale para toda tarefa

1. **Declare o comportamento.** Vincule cada critério a um teste observável. Para um defeito, reproduza a falha antes da correção quando possível. Cubra o caminho de sucesso e o erro relevante.
2. **Mantenha a mudança pequena.** Respeite o escopo da ficha. Preserve edições alheias. Separe mudanças de produto, atualização de dependências e formatação geral. Só acrescente uma dependência se a necessidade e o custo estiverem claros.
3. **Escreva para quem vai manter.** Nomes do domínio, fluxo direto, funções com uma responsabilidade e erros tratados na fronteira correta. Extraia abstrações quando houver um problema concreto. Evite serviços vazios, camadas de repasse, duplicação de regras, funções genéricas sem uso e comentários que repetem o código.
4. **Entregue código verificável.** Sem dados simulados em produção, exceções engolidas, supressões para calar ferramentas, testes que repetem a implementação ou soluções temporárias escondidas. Nunca enfraqueça um critério para declarar sucesso. Não registre segredos, tokens nem dados pessoais.
5. **Demonstre o resultado.** Rode as verificações da ficha. Registre o comando, o diretório e o resultado real. Diferencie falha prévia, regressão e teste não executado. Uma verificação obrigatória pendente impede a aprovação. Nenhum resumo substitui ler o código, inclusive arquivos novos.

## Fronteiras da reconstrução

O [backend](backend/README.md) já existe. A [arquitetura](ARQUITETURA.md) e as [próximas etapas](PROXIMAS-ETAPAS.md) separam o estado atual do plano de produto. Crie apenas o que a tarefa exige.

- **Verificações do backend** · Em `backend/`, instale `npm --prefix api ci --ignore-scripts`, confira `gofmt -l cmd internal`, `go mod verify`, `go mod tidy -diff`, `go vet ./...`, `go test -count=1 ./...`, `go build ./...` e `node --test api/verificar.test.mjs api/contrato.test.mjs`. Na integração, o Codex executa `node qa/testar.mjs` com Docker local. Mantenha em sincronia o OpenAPI e os testes de cada operação. Reserve os ensaios destrutivos para bancos temporários próprios.

- **API em Go e PostgreSQL** · A API modular e o serviço de mensagens ficam em `backend/`. Consulte o [guia](backend/INTEGRACOES.md) antes de alterar provedores. Mantenha os segredos de cada processo separados, os dois tipos de espaço isolados e as sugestões de IA sob revisão humana. Teste envios, cobranças e emissão fiscal com os simuladores de QA. O HTTP interpreta dados e traduz erros. As operações do domínio aplicam as regras. Use consultas parametrizadas e migrações versionadas. A API valida identidade, vínculo ativo, permissão e academia do recurso. Teste acesso cruzado entre academias.
- **Painel Next.js, React e MUI** · Continua na raiz, em `src/` e `public/`. Uma tarefa de backend não altera o painel. Não recrie o projeto, troque o tema ou mova telas. Em tarefas de integração, adapte o transporte e os hooks existentes. Preserve contratos de UI e confira desktop e celular. Use TypeScript estrito. Chaves de cache incluem academia e filtros.
- **Saída do Appwrite** · A API nova começa sem SDK, dados, contas ou credenciais antigos. Os dois clientes já foram migrados. Preserve apenas as pontes HTTP, de mídia e de autenticação em `src/app/api`. Nenhuma regra de negócio nova deve entrar ali. Rode os testes de retirada para impedir a volta do SDK antigo. Nunca apague recursos remotos.
- **Aplicativo Expo** · O app tem repositório próprio. Mude apenas os projetos nomeados na tarefa. Compartilhe o contrato HTTP versionado e tipos gerados. Preserve compatibilidade com versões móveis em uso.
- **Regras críticas** · Valores em centavos, datas com fuso explícito, restrições de integridade e operações repetíveis sem duplicar efeitos. Para a última vaga e para mensalidades concorrentes, teste com PostgreSQL isolado. Dados fictícios apenas em ambientes de teste.

Evite carregar o histórico inteiro para tarefas pequenas. Consulte as seções relevantes da arquitetura e os consumidores reais do código.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
