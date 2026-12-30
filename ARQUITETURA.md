# TreinOPP · Arquitetura em uso

O painel e o aplicativo usam a mesma [API Go](backend/README.md). O servidor principal e o [serviço de mensagens](backend/cmd/mensagens) compartilham o PostgreSQL e separam as credenciais dos provedores. A [dashboard](src/sections/overview/app/view/overview-app-view.tsx), o [menu](src/layouts/dashboard) e o [tema](src/theme) continuam no projeto Next.js. O [aplicativo](https://github.com/Joao-AugustoPF/treinup-app) é um projeto Expo separado. O banco começa sem contas ou dados importados.

## Como as partes conversam

```text
Keycloak ── painel Next.js ─┐
         └─ app Expo ────────┴─ API Go /v1 ── PostgreSQL
                                   ├─ Mercado Pago, NFS-e nacional e Expo Push
                                   ├─ OpenAI ou Anthropic para sugestões de treino
                                   └─ Mensagens Go ── PostgreSQL compartilhado
                                           ├─ Evolution ou WhatsApp Cloud API
                                           └─ OpenAI ou Anthropic para rascunhos
```

1. Os clientes usam o mesmo provedor de identidade e clientes OIDC separados. O [ambiente local](backend/dev/README.md) usa Keycloak, Mailpit e PostgreSQL em Docker. O painel, a API, o serviço de mensagens e a rotina de avisos executam como processos próprios.
2. A [sessão web](src/lib/server/oidc) fica em cookie protegido. Os [Route Handlers](src/app/api) cuidam de login, encaminhamento à API, leitura de mídia e retorno do Mercado Pago. O app usa o navegador do sistema e guarda o token de renovação no SecureStore em dispositivo nativo.
3. A [API](backend/cmd/api) verifica o token e resolve a conta. Cada operação privada valida o vínculo ativo, as permissões e a academia do recurso. A conta pode atuar em academias diferentes. O papel selecionado no painel serve à interface. A autoridade é sempre o servidor.
4. As consultas de tela são isoladas por conta, academia, papel e filtros. A troca de vínculo recria o [cache do painel](src/providers/query-provider.tsx). O formulário de perfil e o cabeçalho compartilham a mesma [consulta](src/features/account/perfil-dados.ts) acima desse cache. Um resultado anterior nunca deve preencher o perfil da próxima academia.
5. As páginas de gestão compartilham os [dados do espaço](src/features/academias/use-espaco-atual.ts) para calcular datas no fuso correto. A API representa personal e academia com o mesmo identificador de espaço. O cadastro de personal cria o vínculo de treinador do titular. Um número de telefone pode mudar de dono. A autorização e o histórico da conversa ficam ligados ao contato do aluno naquele espaço.
6. O [guia de integrações](backend/INTEGRACOES.md) descreve o encaminhamento do WhatsApp, as automações e a operação financeira. Somente atendentes enviam sugestões de IA revisadas. A aprovação do treino passa pelo formulário de prescrição. A rotina fiscal precisa de perfil habilitado e plano elegível.
7. O [contrato](backend/api/openapi.yaml) nasce das [partes versionadas](backend/api/partes). Edite a parte do domínio e execute `node api/gerar.mjs` e `npm --prefix clientes run gerar` em `backend/`. Confira os [tipos do painel](backend/clientes/api.d.ts) e sincronize `types/treinopp-api.d.ts` do Expo. Um contrato compatível continua atendendo versões já instaladas em `/v1`.

## Next.js, Go ou Rust

| Opção | O que favorece a escolha | Custo para o TreinOPP | Quando escolher |
| --- | --- | --- | --- |
| [Next.js com TypeScript](https://nextjs.org/docs/app/guides/backend-for-frontend) e PostgreSQL | Permite expor endpoints para o app, preservar uma linguagem e lançar com menos infraestrutura. | A publicação da API acompanha a do painel. É preciso separar a lógica das páginas e programar tarefas duráveis fora das requisições. | Se o objetivo principal for reduzir o trabalho inicial e a equipe quiser manter apenas TypeScript. |
| [Go](https://pkg.go.dev/net/http) e PostgreSQL | Um serviço com ciclo de publicação próprio, contratos comuns, transações e rotinas que podem compartilhar os módulos da API. | Introduz uma linguagem, uma implantação adicional e a necessidade de manter o contrato sincronizado com os dois clientes. | **Minha escolha para os dois clientes**, com evolução independente do painel e um único lugar para validar reservas e cobranças. |
| [Rust com Axum](https://docs.rs/axum/latest/axum/) e PostgreSQL | Também permite uma API independente, com tipos expressivos e controle sobre recursos. | Exige familiaridade com ownership, programação assíncrona e bibliotecas Rust para a equipe conseguir evoluir o domínio. | Se a equipe já domina Rust ou houver uma necessidade medida que justifique a escolha. |

A decisão por Go acompanha a necessidade de manter dois clientes, testar concorrência em PostgreSQL e operar as rotinas de avisos. Para investigar lentidão, compare consultas, tempo da API e renderização antes de mudar de linguagem.

## Mapa de substituição do Appwrite

| Área | Implementação | Propriedade a preservar |
| --- | --- | --- |
| Conta e vínculo | [Acesso](backend/internal/acesso), [cadastro](backend/internal/cadastro) e [equipe](src/features/management) | Convite de uso único, autorização por academia, revogação e papéis distintos para aluno, treinador, recepção e administrador. |
| Alunos, treinadores e planos | [Cadastros](src/features/alunos), [treinadores](src/features/treinadores) e [planos](src/features/gym-plans) | Dados reais, datas civis, situação, filtros e paginação. A tela não deve criar vínculos ou planos fictícios. |
| Aulas e agenda | [Agenda](backend/internal/agenda/README.md) | A última vaga é disputada no banco. Repetir a presença não cria outra. Fuso da academia explícito. |
| Exercícios e treinos | [Carga MoveKit](backend/catalogo/README.md), [catálogo](backend/internal/catalogo) e [treinos](backend/internal/treinos/README.md) | São 708 exercícios por academia. A busca aceita aliases. Atribuir um treino preserva a prescrição histórica. Manter a autoria dos registros de evolução e a privacidade das avaliações. |
| Financeiro | [Mensalidades](backend/internal/financeiro/README.md) e [Mercado Pago](backend/internal/mercadopago/README.md) | Valores inteiros em centavos. Cobrança manual e checkout da conta vendedora vinculada por OAuth. Validar notificação e consultar o pagamento antes de confirmar a baixa. Reentregas e estornos preservam histórico. |
| Mídia | [Arquivos privados](backend/internal/arquivos/README.md) | Imagens e vídeos ficam no PostgreSQL. A leitura valida acesso e usa um link temporário. A licença do conjunto de dados não inclui os vídeos de avaliação do MoveKit. |
| Comunidade e progresso | [Social](backend/internal/social) | Perfil, privacidade, publicações, curtidas e métricas no escopo da academia. |
| Notificações | [Caixa e fila](backend/internal/avisos/README.md) | Contagem global e páginas. O app consulta até 20 itens e revalida ao retornar. A rotina de entrega verifica permissões e recibos. Envio externo exige ativação explícita. |

## Primeiro fluxo para validar com os dois clientes

- Use o [início rápido](README.md#executar-em-desenvolvimento). Crie a academia, cadastre o treinador e o aluno, gere um convite e entre pelo aplicativo.
- Publique uma aula com uma vaga. Dispute a vaga com dois alunos, confira uma única reserva e registre presença no painel. Feche e reabra o app. Em outra academia os registros anteriores devem permanecer invisíveis.
- Em Treinos → Biblioteca, busque `barbell bench press`. Abra **Supino reto com barra**, crie um modelo e prescreva o treino. Grave uma série como aluno e confira o progresso após entrar novamente.
- Assine um plano, gere uma mensalidade e registre uma baixa manual de teste. Confira a atualização no app e o estorno. Para o caminho online use apenas o ambiente próprio de homologação.
- Consulte os [resultados e restrições dos testes](PROXIMAS-ETAPAS.md). Os ensaios automáticos usam bases descartáveis próprias.

### Quando considerar encerrada a dependência

A retirada local foi [integrada no lote 012](.agents/lotes/012-retirada/02-integracao.md). Os dois clientes compilam sem SDK, endpoint ou chave do Appwrite. A API e o processo de avisos operam na base nova. O painel tem [testes de retirada](qa/painel/retirada.test.mjs) para impedir a volta das rotas de negócio. A [revisão original](MELHORIAS.md) continua disponível como referência do código antigo.

O aplicativo antigo precisa ser substituído no lançamento. Os usuários criam ou ativam uma conta nova e recebem um convite da academia. A instalação local não revoga credenciais do ambiente anterior, desliga serviços antigos nem exclui dados remotos. A homologação de pagamentos e de dispositivos está separada da retirada do SDK.

## Personal online com vários alunos

A API representa o personal como espaço com vínculo de titular e papéis de administrador e treinador, conforme [cadastro](backend/internal/cadastro) e [ensaio de personal](backend/qa/cenarios/personal.mjs). O [painel](src/types/vinculo.ts) valida a seleção contra conta, espaço e papel. O [Expo](../treinup-app/src/context/TenantContext.tsx) resolve o vínculo pelo espaço escolhido. O [servidor](backend/internal/treinos/treinos_detalhe.go) verifica o espaço e autoriza titular do treino, administrador ou treinador responsável. A prescrição é copiada na atribuição e as séries são registradas por treino.

- **Prioridade alta, autorização** · O titular administrador pode consultar e editar os treinos de todos os alunos do espaço. O treinador comum depende da atribuição ao aluno. A interface não substitui a autorização da API. Verificar acesso cruzado aos detalhes e registros com duas contas no [ensaio 097](backend/qa/cenarios/personal-online.mjs), incluindo um usuário de outro espaço.
- **Prioridade média, atribuição** · O cadastro de aluno em espaço personal associa o titular por padrão. A edição pode deixar o aluno sem treinador, como demonstra o ensaio de personal. Antes de ampliar a equipe, verificar a atribuição após editar e testar o acesso do treinador responsável e a ausência de acesso dos demais.
- **Prioridade média, escala** · A listagem de treinos por aluno usa paginação e ordenação por ID no [banco](backend/internal/treinos/treinos_detalhe.go). O [painel](src/features/treinos/treinos-lista.tsx) pagina a listagem. O [Expo](../treinup-app/src/services/workouts.ts) busca até cinco detalhes em paralelo após cada página, gerando até seis requisições por página. Medir latência e carga com vários alunos ativos antes de alterar a estratégia de busca.
- **Limite operacional** · A listagem é por aluno. Uma visão agregada de execução de todos os alunos exigiria contrato e testes próprios de autorização e paginação. Validar os fluxos existentes com dois alunos registrando séries simultaneamente e conferir que cada histórico contém apenas seus registros.
