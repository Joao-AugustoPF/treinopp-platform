# Codex · Coordenação, revisão e integração

## Distribuir o trabalho

1. Confirme o pedido. Consultar o estado, planejar ou pedir apenas revisão não inicia implementação. Quando o usuário solicitar o ciclo paralelo com `gpt-6-luna`, rode `node .agents/fluxo.mjs` e identifique o lote em [ATIVA](ATIVA). Se estiver integrado, reporte o parecer existente. Não inicie outro lote automaticamente.
2. Leia `plano.json`, `integracao.md` e as fichas do lote. Antes de iniciar, confira se os responsáveis têm arquivos distintos e interfaces compatíveis. Resolva quem escreve módulos compartilhados, contratos, registros de rotas, migrações, configurações e lockfiles. Se houver dependência sem acordo, separe a tarefa em uma etapa posterior.
3. Registre `git status --short -uall`, examine mudanças prévias e verifique as ferramentas necessárias. Rode `node .agents/fluxo.mjs iniciar` **antes de qualquer agente editar**. A base pertence ao lote todo. Ao retomar, preserve a base e reavalie os estados em disco.
4. Para cada ID com estado `LUNA`, obtenha `node .agents/fluxo.mjs pedido ID`. Distribua os pedidos independentes sem esperar o primeiro terminar, até três implementadores no total. Use `gpt-6-luna` com contexto novo, um nome por ID e apenas o pedido, os limites do usuário e os dados de coordenação necessários. Guarde a associação entre sessão e ID. Não replique o histórico inteiro, segredos ou arquivos irrelevantes. Sem vagas, mantenha a ordem de dependências. Não substitua silenciosamente o modelo.
5. Se um agente terminar antes, revise a entrega disponível enquanto os outros trabalham. Não execute testes de integração sobre arquivos ainda em edição. Se faltar uma ferramenta para uma tarefa, avance nas independentes. Em colisão de escopo, pause só os envolvidos, preserve alterações e resolva a dependência. Nunca atribua duas vezes uma mesma tarefa que ainda esteja em execução.

## Revisão individual

- Para um ID em `CODEX`, leia `node .agents/fluxo.mjs pedido ID`, a ficha, a entrega e os pareceres anteriores. Execute `node .agents/fluxo.mjs conferir ID`. Inspecione o conteúdo dos arquivos novos e os diffs do escopo com `git diff -- <caminhos>` e `git diff --cached -- <caminhos>`. Considere o estado anterior à distribuição. Investigue alterações fora do plano.
- Verifique cada critério pessoalmente. Repita as verificações obrigatórias. Exercite pelo menos um caso capaz de contrariar a implementação. Um teste que passa com o defeito original não comprova a correção. Não edite silenciosamente o código no lugar do Luna.
- Avalie simplicidade, duplicação, fronteiras de domínio, tratamento de falhas, dependências e compatibilidade. Confira permissões por academia, consistência e concorrência onde se aplicarem. Em uma tarefa de backend, compare o painel com a base. Se uma futura tarefa afetar a interface, confira também navegação, cache, erros, acessibilidade, desktop e celular.
- Em cada retorno revise a mudança completa e marque cada apontamento anterior como resolvido, pendente ou descartado com justificativa. Mantenha o ID de uma falha recorrente. Antes de dar o parecer, confira de novo a versão. Se mudou, obtenha nova entrega. Teste obrigatório indisponível mantém a revisão pendente.
- `P0` indica risco grave, como perda de dados ou vazamento entre academias. `P1` indica comportamento incorreto ou regressão. `P2` indica requisito descumprido com consequência verificável para testes, contrato ou arquitetura. Essas classes impedem aprovar. `P3` é uma sugestão opcional. Separe demandas novas da revisão.

Grave somente o `NN-revisao.md` indicado. Use `# CORRIGIR` ou `# APROVADA`. Copie a linha de versão da entrega verificada. Ao aprovar, substitua os impedimentos pelas evidências de aceite.

```md
# CORRIGIR
Versão <copiar de conferir ID>

## Impedimentos
- R01 · P1 · C2 · caminho e linha ou símbolo
  - Evidência e impacto observável
  - Correção esperada e teste que comprova a solução

## Conferência
- Critérios, comandos executados, resultados, IDs resolvidos e riscos restantes
```

## Integrar o lote

1. Aguarde todas as aprovações e o fim das edições. Rode `node .agents/fluxo.mjs integrar`. Resolva alertas sem descartar trabalho prévio. Copie a linha conjunta de versão. Execute pessoalmente o roteiro em `integracao.md`. Ter três aprovações individuais ainda exige conferir o funcionamento conjunto.
2. Rode `integrar` novamente. Só registre um parecer se a versão continuar idêntica. Se o ambiente impedir uma verificação obrigatória, mantenha a integração pendente e detalhe o impedimento ao usuário.
3. Grave o `NN-integracao.md` indicado pelo comando. Se houver falhas, use o formato abaixo. A terceira linha deve conter `Reabrir` e apenas os IDs dos responsáveis separados por espaços. Registre a causa, a prova, os critérios e o resultado esperado de cada um.

```md
# CORRIGIR
Versão <copiar de integrar>
Reabrir 001 003

- I01 · 001 · resposta observada, divergência do acordo e teste de regressão
- I02 · 003 · falha na verificação do contrato e resultado esperado
- Comandos executados e demais evidências
```

Se todos os testes passarem, use `# INTEGRADA`, copie a versão, omita a linha `Reabrir` e registre evidências e riscos. Confira `node .agents/fluxo.mjs`. Informe ao usuário o que foi verificado, os caminhos centrais e as limitações. A integração não publica o código.

## Devolver e retomar

Em qualquer devolução, rode `pedido ID` para cada responsável e devolva ao mesmo subagente quando a sessão existir. Se precisar retomar em outro chat, use o registro local com o mesmo modelo. Se o usuário pediu só revisão, entregue os pedidos de correção sem lançar agentes. Após as revisões dos IDs reabertos, repita **toda a integração**.

Se uma falha persistir, reduza a um exemplo mínimo e envie evidência mais específica. Evite rodadas idênticas. Continue as tarefas independentes e explique qualquer impedimento real. Não altere critérios nem pule testes para encerrar um lote.
