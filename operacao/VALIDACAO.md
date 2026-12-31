# Validação do piloto · 31 de dezembro de 2026

## Candidata `release/piloto-v1`

- **Painel** · Na raiz, `node --experimental-transform-types --test --test-concurrency=2 qa/painel/*.test.mjs` passou nos 216 testes. `npm run fm:check` e `npm run icones:check` passaram com 95 ícones locais.
- **API** · Em `backend`, passaram formatação, verificação e compilação Go, testes dos contratos, tipos dos clientes e `node qa/testar.mjs` com Docker. Foram conferidas 49 migrações, 87 tabelas e 200 operações. A caixa recebe eventos de aula, treino, mensalidade e comunidade com push desligado. A concorrência entre as rotinas não duplicou avisos.
- **Implantação** · Seis testes em `node --test operacao/*.test.mjs`. Construí as imagens `servidor` e `painel` a partir de uma cópia limpa dos arquivos preparados para o commit. Na raiz, `node operacao/ensaio.mjs piloto-31-0612 --dokploy` passou nas nove verificações HTTPS, incluindo 404 para administração e descoberta do realm master. O Chromium completou cadastro, confirmação local, liberação, revogação e nova liberação de academia e personal. O proxy de teste substituiu o Traefik e o Mailpit reteve os e-mails. Este resultado não confirma DNS, TLS ou entrega de e-mail no servidor real.
- **Aluno** · Em `treinup-app`, passaram os 40 testes com `node --experimental-strip-types --test --test-concurrency=2 tests/*.test.mjs`, tipos, lint e contrato. A exportação do Expo gerou os pacotes JavaScript de Android e iOS com as duas origens públicas conferidas em cada pacote. O toque ao abrir o app foi coberto por teste com emissor simulado. Ainda faltam os aplicativos assinados e o teste de entrega em aparelhos.

## Ensaios anteriores · 30 de dezembro de 2026

Os ensaios usaram a candidata local, sem contas de clientes.

| Diretório | Comando ou ensaio | Resultado |
| --- | --- | --- |
| Painel | `npm test`, `npm run typecheck`, `npm run lint`, `npm run fm:check`, `npm run icones:check`, `npm run build` | 216 testes passaram. Tipos, lint, formato, catálogo de ícones e build aprovados. |
| Painel | `node --test operacao/preparar.test.mjs`, `node --test backend/dev/ambiente.test.mjs` | Aprovação dos cinco testes de publicação e da suíte do ambiente local. |
| `backend/` | `node ci/verificar.mjs rapido` e `node ci/verificar.mjs postgres` | Go, contrato e cenários HTTP aprovados. O PostgreSQL temporário aplicou, reverteu e reaplicou 49 migrações. A suíte verificou 200 operações de `/v1`. |
| `backend/` | `node internal/migracoes/ensaio.mjs`, `node qa/recuperacao.mjs`, `node qa/carga.mjs` | Migração, restauração de cópia independente e 120 leituras locais com até seis simultâneas passaram. |
| `backend/` | `node --test dev/oidc.integracao.mjs` e `node qa/navegador/identidade.cjs` | Em ambiente descartável com Keycloak e Mailpit, cadastro, e-mail, PKCE, identidade única dos clientes, renovação e recuperação de senha passaram. O ensaio usou um receptor de callback local. |
| `backend/` | `node --experimental-strip-types qa/navegador/produto.mjs` e os cenários `aulas`, `treinos`, `triagem`, `matriculas` e `central` da mesma pasta | Chromium com painel compilado em 1440 e 390 px. Cadastro de personal, convites, aulas, treinos, revisão humana, trancamento, congelamento, troca de plano, transferências e gestão de rede passaram. Cobranças e serviços externos simulados. |
| App | `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:contract` e `npx expo export --platform all` com origens de QA | 35 testes passaram. Contrato sincronizado. Gerados pacotes JavaScript para Android, iOS e web. |
| App | Exportação web do Expo em Chromium contra a API Go e PostgreSQL temporário com login simulado | Em 360 a 390 px, triagem por toque e lista, mapa recebido pela equipe, reserva e cancelamento, registro de séries, histórico após nova sessão, troca de espaço e pedidos de exclusão com e sem vínculo passaram. O primeiro acesso rejeitou convites inválidos e substituídos, orientou a usar o código atual e abriu o treino do aluno após o aceite. O vínculo persistiu no novo login. |
| Android | Instalação limpa via `yarn install --frozen-lockfile --offline`, `expo prebuild --platform android --no-install`, `gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64`, `aapt2`, `apksigner` e `adb` | APK local da versão 1.0.0 aberto sem Metro em emulador Android 16. O sistema resolveu o retorno do login e da saída. Ao cancelar a abertura do navegador, as quatro ações da tela de entrada voltaram a ficar disponíveis. A câmera está habilitada. Ausentes sobreposição, microfone e escrita em armazenamento externo. HTTP desativado. |
| Android | Expo em modo de desenvolvimento, emulador Android 16, Keycloak, API Go e PostgreSQL descartáveis | O retorno por `treinopp://auth/callback` abriu o convite. O aceite vinculou o aluno. Após fechar o processo e reabrir, a ficha retomou a segunda série. A API da equipe recebeu as duas séries e a triagem. Reserva, cancelamento e histórico de medidas passaram. Repeti a entrada por convite e a saída local depois de corrigir o redirecionamento e a confirmação no perfil. |
| iOS | `expo config --type introspect --json` com perfil de produção e origens sintéticas | Conferidos o identificador `com.treinopp.app`, o esquema `treinopp` e as descrições da câmera e da biblioteca de fotos. Sem compilação nativa para iOS. |
| Piloto | `docker build` dos alvos `servidor` e `painel` e `node operacao/ensaio.mjs qa-139bea2` | As duas imagens foram compiladas do código local, com instalação das dependências dentro do Docker. As sete verificações HTTPS passaram. Chromium completou cadastro, confirmação por Mailpit, definição de senha, liberação, revogação, nova liberação, criação do espaço e retorno ao painel. Academia em 1440 px e personal em 390 px. Sem portas públicas nem correio externo. |

O p95 das leituras locais foi 10,18 ms para identidade, 11,06 ms para alunos, 34,90 ms para catálogo e 19,96 ms para isolamento. A amostra usa dados sintéticos e não estima capacidade de produção.

O APK do ensaio usa assinatura local, arquitetura do emulador e origens de exemplo. Foi compilado antes dos últimos ajustes de navegação e perfil. Não o distribua.

No cliente de desenvolvimento, uma cópia temporária indicou um navegador de QA para abrir o login local, pois o Chrome do emulador exigia configuração inicial. Foi possível conferir o login com PKCE e o retorno ao Android. Cancelar a saída manteve o perfil aberto e confirmar encerrou a sessão do aplicativo. A saída no navegador padrão ficou pendente. O navegador de QA não faz parte do aplicativo entregue.

Na base descartável, conferi os valores gravados para as duas séries, com 11 repetições de 11 kg e 10 de 10 kg. A triagem confirmou pelo toque o joelho esquerdo na figura feminina, com a opção de rigidez. O cancelamento da reserva recompôs as seis vagas. O histórico manteve 71,5 kg após novo login. Todos os registros eram de teste.

Após os ajustes, repeti os 35 testes do app, a análise de tipos, o lint, a verificação de contrato e a exportação das três plataformas. No Chromium a 375 px, a exportação final passou pelo primeiro acesso, tratamento de convite substituído, vínculo, abertura do treino, novo login e cancelamento da saída. Ao confirmar a saída e recarregar a página, o app voltou à entrada.

## O que continua pendente

- Confirmar DNS e TLS de `painel.treinopp.com`, `api.treinopp.com` e `login.treinopp.com`. Configurar SMTP e as credenciais de produção no Dokploy. Validar as nove verificações contra os serviços publicados.
- Confirmar login, recuperação e retorno ao app nos domínios reais. Conferir as origens do perfil de produção nos pacotes assinados, instalar em Android e iOS e homologar antes de enviar às lojas. Validar entrega de push depois de configurar Firebase e Apple.
- Designar quem atende os protocolos de exclusão. Revisar responsável, contato, tratamento de dados de saúde, retenção, declarações de privacidade e textos das lojas antes de expor as páginas aos clientes. O protocolo registra um pedido para análise manual.
- Homologar separadamente Mercado Pago por vendedor, NFS-e, WhatsApp, provedores de IA e notificações externas antes de oferecer esses recursos. Os ensaios locais não processaram transações nem dispararam mensagens para clientes.
- Ensaiar recuperação no servidor escolhido e acompanhar alertas de disponibilidade. Seguir o [guia de operação](README.md) e a [homologação](../HOMOLOGACAO.md).
