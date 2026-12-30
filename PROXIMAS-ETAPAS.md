# TreinOPP · Próximas etapas

**Meta de entrega** · O gestor organiza a academia ou o espaço de personal trainer no painel atual. O aluno usa o Expo para consultar a própria situação, reservar aulas e registrar treinos. Os dois veem as mesmas informações após entrar de novo. A API Go e uma base PostgreSQL nova passam a atender os dois clientes. A interface do painel é a referência visual.

## O que já pode ser demonstrado

| Lote integrado | Resultado verificado | Evidência |
| --- | --- | --- |
| 001 · Fundação | Processo HTTP, saúde, banco descartável e contrato inicial | [Integração](.agents/lotes/001-fundacao/01-integracao.md) |
| 002 · Acesso e cadastros | Validação de token, duas academias, vínculos, alunos, convites, treinadores e exercícios | [Integração](.agents/lotes/002-acesso/01-integracao.md) |
| 003 · Operação | Mensalidade e baixa manual únicas, estorno, reserva, presença, treinos e avaliações | [Integração após corrigir a concorrência](.agents/lotes/003-operacao/02-integracao.md) |
| 004 · Preparação | Tipos gerados, migrações persistentes e CI | [Integração](.agents/lotes/004-preparacao-clientes/01-integracao.md) |
| 005 · Identidade e equipe | Keycloak local, login dos dois clientes, convites e reservas próprias | [Integração](.agents/lotes/005-identidade/01-integracao.md) |
| 006 · API do piloto | Cadastros, horários, controle de vagas, condições da assinatura e histórico financeiro | [Integração corrigida](.agents/lotes/006-api-piloto/02-integracao.md) |
| 007 · Produto | [708 exercícios MoveKit](backend/catalogo/README.md), treinos, progresso, perfil, comunidade e Mercado Pago por vendedor em teste local | [Integração](.agents/lotes/007-produto/01-integracao.md) |
| 008 · Clientes | Sessão do painel pelo Keycloak, escolha da academia e arquivos privados na API | [Integração](.agents/lotes/008-clientes/01-integracao.md) |
| 009 · Operação do painel | Alunos, planos, assinatura, cobrança manual, estorno e avisos da API | [Integração com paginação corrigida](.agents/lotes/009-operacao-painel/02-integracao.md) |
| 010 · Treinamento | Catálogo, vídeo próprio, equipamentos, prescrição, treinadores, agenda, avaliações, aulas, vagas e presença | [Integração do treinamento](.agents/lotes/010-treinamento/01-integracao.md) |
| 011 · Gestão e comunicação | Dashboard por papel, equipe, convites, dados da academia, perfil, preferências, comunidade, avisos e histórico | [Integração com os dois clientes](.agents/lotes/011-gestao/02-integracao.md) |
| 012 · Retirada do Appwrite | Painel e Expo sem o SDK antigo. Perfil único por academia, cadastro e preferências validados nos clientes | [Integração corrigida](.agents/lotes/012-retirada/02-integracao.md) |
| 013 · Atualizações do painel | Next 16, React 19, MUI 9, MUI X 9, tabelas e navegação acessível, ficha responsiva, créditos e ícones locais | [Integração com quatro papéis](.agents/lotes/013-painel/01-integracao.md) |
| 014 · Homologação local | Piloto verificado com banco restaurado, isolamento, catálogo, painel e medições locais. Mercado Pago externo, Chrome Android, iOS nativo e push ainda pendentes. | [Integração e limites](.agents/lotes/014-homologacao/01-integracao.md) |
| 015 · Fluxo | As alternâncias de tipos gerados pelo Next em dev e build preservam o histórico de revisão. | [Integração](.agents/lotes/015-fluxo-next/01-integracao.md) |
| 016 · Personal | Espaço de personal, vínculo do titular, acompanhamento de inativos e caixa mensal. | [Integração](.agents/lotes/016-personal/01-integracao.md) |
| 017 · Conexões | Cloud API, controle de IA por espaço e recorrência por vendedor no Mercado Pago. | [Integração](.agents/lotes/017-conexoes/01-integracao.md) |
| 018 · Serviços | Processo de mensagens com Evolution, prescrição assistida e integração nacional de NFS-e. | [Integração corrigida](.agents/lotes/018-servicos/03-integracao.md) |
| 019 · Atendimento | Fila e treinador, respostas rápidas, IA revisável e automações com consentimento. | [Integração corrigida](.agents/lotes/019-atendimento/02-integracao.md) |
| 020 · Painel | Primeiro acesso do personal, histórico, caixa, gestão de recorrência, nota e treino revisado. | [Integração](.agents/lotes/020-painel/01-integracao.md) |
| 021 · WhatsApp | Canal, equipe, conversa, revisão e consentimento no painel. | [Integração](.agents/lotes/021-whatsapp/01-integracao.md) |

Veja o [guia de integrações](backend/INTEGRACOES.md) para operar um espaço de personal ou academia, preparar os provedores e tratar pendências. A [medição de navegação](backend/dev/NAVEGACAO.md) separa compilação, rede e exibição da tela.

O [contrato OpenAPI](backend/api/openapi.yaml) gera os tipos dos dois clientes. O [ensaio local](backend/README.md#ensaio-completo) recompila a API, recria o banco temporário e confirma os cenários HTTP. O [provedor local](backend/dev/README.md) emite os tokens. No painel, a sessão, a seleção de academia, os alunos, os planos, a cobrança e o treinamento já usam a API Go. A lista de alunos aceita filtros por treinador e ordenação no servidor. A pesquisa de exercícios aplica a dificuldade antes da paginação.

No [aplicativo Expo](https://github.com/Joao-AugustoPF/treinup-app), o teste em dois contextos do navegador com API e banco isolado reservou a última vaga com respostas 201 e 409. A reserva e as séries do treino persistiram após entrar de novo. Duas confirmações da presença geraram uma única presença. No emulador Android, com navegador de teste restrito ao provedor local, o aluno abriu a ficha MoveKit, registrou uma série e reservou uma vaga. Ao reiniciar o app, a sessão e os dois registros foram preservados. Os pacotes JavaScript de Android e iOS foram exportados. Faltam validar Chrome, iOS nativo e o recebimento de push em dispositivos com credenciais do aplicativo.

## Homologação e lançamento

O [roteiro de operação](HOMOLOGACAO.md) reúne verificação dos clientes, monitoração, teste de restauração e critérios para ativação e reversão. Consulte os [pareceres do lote 014](.agents/lotes/014-homologacao/) para conferir a execução local. O ambiente de produção exige validação externa antes de publicar.

Na [fila de agentes](.agents/README.md), cada lote distribui arquivos exclusivos para até três agentes Luna. O Codex revisa as entregas individuais, devolve defeitos aos responsáveis e verifica a integração. Os documentos de integração registram as evidências de cada etapa.

| Ordem | Entrega e dependências | Como confirmar |
| --- | --- | --- |
| Homologação externa | Validar a conta própria de teste do Mercado Pago, os webhooks HTTPS, o navegador padrão e o push no Android e iOS nativos. | Registrar os pagamentos de teste com estorno, a conciliação por vendedor, as builds compatíveis e os resultados por dispositivo. |
| Atendimento e IA | Parear o número piloto na Evolution e validar também a Cloud API oficial com um número de teste. Conferir a revisão de respostas e treinos com os dois provedores de IA. | Verificar consentimento, bloqueio, troca de responsável e de telefone, cota, descarte de sugestão, duplicidade e procedimento para envio incerto. |
| Recorrência e NFS-e | Homologar uma assinatura e a autorização fiscal de cada prestador habilitado no sistema nacional. | Conferir a conta do recebedor, cancelamento e conciliação de uma parcela, DPS, consulta da nota e falha sem reemissão em duplicidade. |
| Publicação | Definir os responsáveis, o ponto de recuperação, as versões e a comunicação de ativação de conta. | Publicar apenas com aprovação específica e acompanhar as primeiras academias. |

## Decisões confirmadas para a entrega

- O catálogo inicial inclui os 708 exercícios de [MoveKit](https://movekit.com) sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Os dados da [carga local](backend/catalogo/README.md) já vêm na migração e a API os instala por academia no PostgreSQL, sem consultar o MoveKit. O gestor acessa a biblioteca em Treinos, na aba Biblioteca. São 418 iniciantes, 240 intermediários e 50 avançados. A tradução da fonte cobre 697 títulos. Os 11 restantes foram complementados, com resumos compostos a partir dos músculos e equipamentos. A busca aceita nomes, aliases, equipamentos, movimentos e músculos, com ou sem acentos. A personalização e o arquivamento são preservados no reprocessamento, sem afetar o histórico dos treinos ou outras academias. Mostrar os créditos no painel e no aplicativo. As prévias de vídeo e os pôsteres de avaliação ficam fora da distribuição.
- O provedor é Keycloak em Docker local. O painel e o app usam o mesmo realm e clientes separados com PKCE. O emissor de desenvolvimento fica no loopback. Recuperação de senha usa captura de e-mail local.
- Preservar as funções de comunidade, progresso, notificações, perfil e privacidade do aplicativo. O checkout de trabalho é `C:\src\treinup-app` na base `ed3d34d`. Preservar telas e navegação.
- Além da baixa manual, cada espaço conecta sua própria conta do Mercado Pago e recebe diretamente as mensalidades. Usar OAuth com PKCE e Checkout Pro de vendedor, priorizando Pix e cartão. Não introduzir comissão da plataforma sem decisão do produto. Um retorno de navegador não confirma uma baixa. Verificar a notificação, consultar o provedor, conferir vendedor, referência, moeda e total e conciliar estorno e repetição com histórico.
- A implementação consulta os fluxos de link, OAuth e notificação do Flicapp e os adaptadores de pagamentos de lojistas e checkout do Envio Fácil. Não compartilhar as credenciais entre projetos. Usar apenas testes locais ou sandbox configurado para o TreinOPP.
- Referências técnicas de [Keycloak](https://www.keycloak.org/server/containers), [autorização do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/security/oauth/creation), [marketplace](https://www.mercadopago.com.br/developers/pt/docs/split-payments/split-1-1/integration-configuration/integrate-marketplace) e [notificações](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications).

Conferir o [checklist de saída do Appwrite](ARQUITETURA.md#quando-considerar-encerrada-a-dependência).
