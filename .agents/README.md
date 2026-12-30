# Implementação paralela com revisão do Codex

Cada lote reúne até três tarefas independentes. Cada Luna é responsável por um conjunto exclusivo de arquivos na mesma pasta. O Codex organiza a divisão, revisa o resultado de cada tarefa e verifica o conjunto antes de encerrar.

## Iniciar em um chat

No Codex, envie este pedido quando quiser executar o próximo lote.

> Execute o lote ativo com até três subagentes gpt-6-luna em paralelo. Revise cada entrega, devolva as correções aos responsáveis e teste a integração. Preserve o frontend.

O mesmo pedido retoma um lote interrompido. Para consultar o andamento ou pedir somente revisão, diga isso explicitamente. O comando abaixo só mostra o estado. Use Git e Node.js 22 ou superior na raiz.

```sh
node .agents/fluxo.mjs
```

## Definir o trabalho

Confira [ATIVA](ATIVA), o plano JSON e o acordo da pasta correspondente. O [histórico de integração](../PROXIMAS-ETAPAS.md) guarda os resultados, inclusive falhas e novas rodadas. Para um lote já integrado, abra outro lote antes de editar o produto.

- O coordenador prepara contratos e mudanças compartilhadas antes de tirar a base. Reserve até três grupos de arquivos que possam ser implementados e testados de forma independente. Testes do conjunto e publicação ficam separados.
- Use esforço alto para transações, permissões e migrações e esforço médio para tarefas pequenas e bem especificadas. No coordenador, Max é uma boa escolha para revisar o conjunto. Reserve Ultra para um problema que exija investigação longa, se o seletor do modelo oferecer essa opção.
- Enquanto os agentes trabalham, use diretórios de saída distintos. O coordenador é o único a instalar dependências, regenerar contratos comuns, iniciar Docker e executar builds do conjunto. Em testes individuais, cada agente usa seu próprio cache do TypeScript.
- Em caso de defeito, devolva somente a tarefa responsável, com o erro reproduzido e o resultado esperado. Refaça a verificação sobre a versão corrigida. Não deixe uma falha de interface passar só porque os testes unitários ficaram verdes.

## Também funciona em chats separados

O coordenador executa `iniciar` antes de distribuir os pedidos. Cada pedido pode ser colado em uma conversa diferente na mesma pasta. Em PowerShell, acrescente `| Set-Clipboard` ao comando de um pedido para copiá-lo.

| Comando na raiz | Quando usar |
| --- | --- |
| `node .agents/fluxo.mjs` | Conferir o lote e o próximo papel de cada ID sem criar arquivos. |
| `node .agents/fluxo.mjs iniciar` | O Codex registra a base local uma vez. Repetir preserva a base e as entregas existentes. |
| `node .agents/fluxo.mjs pedido 040` | Obter uma instrução para o implementador ou revisor de 040. Use também 041 e 042. |
| `node .agents/fluxo.mjs conferir 040` | Obter a versão da tarefa, os arquivos alterados por ela e alertas de escopo. Substitua 040 pelo ID correspondente. |
| `node .agents/fluxo.mjs integrar` | Quando todas estiverem aprovadas, obter a versão conjunta, o roteiro e o caminho para o parecer final. |

O auxiliar local calcula estados. Os agentes do chat executam implementações, testes e revisões. O comando não chama modelos, implementa bloqueios de escrita ou identifica o autor físico de uma edição. Dois agentes que precisarem alterar o mesmo arquivo devem acordar um único responsável ou separar as etapas.

## Retomar e corrigir

1. [ATIVA](ATIVA) aponta para uma pasta em `.agents/lotes/`. `base.json` guarda localmente a referência Git e resumos dos arquivos já modificados. Preserve edições prévias. Não compartilhe a base ou a recrie sobre um trabalho em curso.
2. O [Luna](luna.md) grava `01-entrega.md` na pasta da sua tarefa. O [Codex](codex.md) grava `01-revisao.md` ali. Se houver correções, o mesmo responsável apresenta `02-entrega.md`. Preserve os números e a primeira linha dos modelos.
3. Cada versão considera o escopo da tarefa. Uma edição no banco não invalida a revisão isolada do servidor. Entradas, saídas e erros que envolvem mais de uma tarefa são verificados na integração. Uma mudança em arquivo já aprovado exige nova entrega do escopo afetado.
4. O Codex salva `01-integracao.md` na pasta do lote. Um pedido de correção identifica os responsáveis. Os demais pareceres continuam válidos. Depois das novas revisões, o Codex repete a integração completa e grava `02-integracao.md`. Só `INTEGRADA` encerra o lote.
5. Se surgir um arquivo fora dos escopos, preserve-o e identifique a origem antes de integrar. Se outra pessoa tiver trabalho legítimo fora do lote, separe as alterações em coordenação com ela. Não apague trabalho, regrave a base ou amplie critérios para obter aprovação.

A comparação inclui arquivos novos visíveis ao Git, modificados e excluídos. Registros de rodadas e arquivos ignorados ficam de fora. Ela não recupera o conteúdo anterior de arquivos que já estavam modificados. O app Expo exige uma verificação própria no repositório dele.

O Next.js 16 usa pastas diferentes para os tipos de rota em desenvolvimento e no build. No arquivo rastreado `next-env.d.ts` da raiz, o fluxo considera equivalentes apenas os dois imports gerados de `routes.d.ts` e `root-params.d.ts` quando mudam juntos entre `.next/dev/types/` e `.next/types/`. Edições manuais, mudanças no índice e alterações em `AGENTS.md` continuam visíveis. Ao atualizar o Next, confira os blocos de documentação e de avisos que o servidor de desenvolvimento administra em `AGENTS.md` antes de distribuir um novo lote.

## Preparar um lote novo

O Codex usa o [modelo de tarefa](modelo-tarefa.md) para criar fichas com IDs numéricos únicos. Cria uma pasta nova em `.agents/lotes/` com `plano.json` e `integracao.md`, seguindo a estrutura do primeiro lote. O campo `escopo` aceita caminhos relativos ao repositório com `/`. Uma barra final reserva a pasta inteira. Sem barra final, reserva só o arquivo. Não use curingas. Caminhos sobrepostos impedem iniciar.

Atualize [ATIVA](ATIVA) antes de iniciar a nova base e preserve o lote anterior. Valide o controle com `node --test .agents/fluxo.test.mjs`. As instruções comuns ficam em [AGENTS.md](../AGENTS.md).

Em um clone novo, a base local dos lotes antigos não existe porque é ignorada pelo Git. Os pareceres assinados pela versão continuam como histórico. Crie uma pasta e um identificador novos para o próximo trabalho. Não regenere a base de um lote com rodadas já registradas.
