# Homologação e recuperação do TreinOPP

Use este roteiro antes de promover uma versão. Os testes locais trabalham com dados sintéticos. Os resultados executados ficam nas [etapas e evidências](PROXIMAS-ETAPAS.md) e nos pareceres de integração. As contas, identificadores das lojas e segredos de homologação e produção ficam fora dos repositórios.

## Preparar a versão candidata

| Componente | Conferência | Condição de saída |
| --- | --- | --- |
| API e PostgreSQL | Em `backend/`, execute `node ci/verificar.mjs rapido` e `node ci/verificar.mjs postgres` com Docker local e as versões do [guia](backend/README.md). | Contrato gerado atualizado, testes Go e ensaio HTTP sem falhas. Migrações reversíveis na base temporária. |
| Continuidade | Na mesma pasta, execute `node qa/recuperacao.mjs` e `node qa/carga.mjs`. | Banco restaurado responde como esperado. Todas as requisições do ensaio terminam com status e conteúdo previstos. Guarde mediana, p95, máximo e concorrência com a versão do código. |
| Painel | Na raiz, siga as [verificações](README.md#verificações). Para o navegador, use o ensaio abaixo. | Tipos, testes, lint, formatação, ícones, produção e navegação verificados. |
| App | No checkout do Expo, `yarn install --frozen-lockfile`, `yarn test`, `yarn typecheck` e `yarn lint`. Confira `node ../treinopp/backend/clientes/verificar.mjs ../treinopp/backend/api/openapi.yaml types/treinopp-api.d.ts` na mesma máquina. | Tipos iguais aos do servidor, exportação de Android e iOS conferida. Antes de distribuir, instalar os aplicativos nativos assinados pela equipe em dispositivos e concluir os testes externos. |

A versão do app compatível é a que contém o cliente `/v1` e o retorno `treinopp://auth/callback`. O número público `1.0.0` por si só não identifica a revisão. Registre o commit de cada repositório, a migração alcançada, a imagem do Keycloak, o número da build do app e os hashes dos artefatos antes de promover. A versão com Appwrite não conversa com essa API. Uma mudança incompatível exige manter o contrato anterior até atualizar os clientes ativos.

### Ensaio de interface

Inicie a API, Keycloak e o painel como no [início rápido](README.md#executar-em-desenvolvimento). Prepare uma conta fictícia de administrador de uma academia de teste com o catálogo padrão. O ensaio só lê e navega. Em `backend/qa/navegador` instale `npm ci --ignore-scripts` e `npx playwright install chromium`, ou indique o executável local em `CHROMIUM_PATH`.

Forneça `QA_EMAIL` e `QA_SENHA` apenas ao processo de teste pelo gerenciador de segredos local e execute `npm run painel`. Não cole credenciais em mensagens, comandos salvos ou arquivos do projeto. O navegador aceita apenas as origens locais do painel e do Keycloak. O teste inicia com um cookie de preferências truncado, verifica a dashboard, usa o teclado, simula indisponibilidade ao buscar um exercício, repete a operação e confere a mesma ficha no computador e no celular.

### Aceitação do catálogo MoveKit

Na academia nova de homologação, abra Treinos → Biblioteca no painel. Confira 708 exercícios e filtre por Dificuldade para conferir 418 iniciantes, 240 intermediários e 50 avançados. Volte a Todas. Em Pesquisar exercícios, procure `Supino reto com barra`, substitua o texto por `Barbell bench press` e abra a mesma ficha. Confira os créditos MoveKit e a licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com as [regras de atribuição](backend/catalogo/README.md). A carga não inclui imagens, vídeos ou prévias da fonte.

Para conferir a ficha no app compatível, use uma conta de aluno fictício com esse exercício já atribuído em um treino. Entre como esse aluno, selecione a academia e abra o treino atribuído. A academia recém-criada recebe apenas o catálogo. A navegação deste roteiro é somente leitura.

Para reproduzir edição, arquivamento, isolamento entre duas academias e reinstalação sem sobrescrever a edição local, use o cenário [exercicios.mjs](backend/qa/cenarios/exercicios.mjs) na suíte `node ci/verificar.mjs postgres`, em `backend/`, com banco descartável próprio. Não execute essas alterações em dados reais.

### Sinais e limites operacionais

- `GET /healthz` acompanha o processo. `GET /readyz` acompanha a disponibilidade do banco. Monitore separadamente a autenticação OIDC, a rotina de avisos, os webhooks e a idade das cobranças pendentes. Uma resposta de saúde isolada não confirma o funcionamento desses serviços.
- O [servidor HTTP](backend/cmd/api/main.go) limita leitura, escrita e ociosidade. O [roteador](backend/cmd/api/config.go) limita chamadas privadas. No piloto são até dez conexões de banco por processo de API e cinco por processo de avisos. Imagens admitem 10 MiB e vídeos, 50 MiB. No proxy, limite corpo, conexões e frequência conforme a rota. Preserve requisições Range para vídeo.
- Colete os diagnósticos de falhas e lentidão por grupo de operação. Calcule a proporção de erros usando o volume total do proxy. Acompanhe p95 das leituras separadamente dos uploads. Como configuração inicial, alerte após três verificações de prontidão malsucedidas com intervalo de dez segundos. Para a latência, defina o limite a partir do piloto em infraestrutura comparável. Estes valores são sugestões para homologação.
- Se a prontidão falhar, retire a instância do tráfego, confira conectividade, saturação e migrações e só reintroduza depois do teste de leitura. Em falha de pagamento, mantenha a mensalidade pendente enquanto verifica assinatura, vendedor e conciliação. Em fila represada, confira o processo de avisos e os recibos antes de reenviar.
- Proteja o [Next.js atrás de proxy](https://nextjs.org/docs/app/guides/self-hosting) e exponha apenas HTTPS no ambiente externo. A API local escuta em loopback. Ao usar outro host ou contêiner, planeje o acesso privado à API e aponte o encaminhamento para a interface correta. Não exponha bancos, administração do provedor, Mailpit ou portas de teste. Desligue `EXPO_WEB_LOCAL` e não use binário compilado com a etiqueta `treinopp_qa` fora dos testes.
- Redija os logs do proxy antes da coleta. Descarte a URL completa, query, corpos, e-mails, dados pessoais, cookies, cabeçalhos de autorização e códigos de autenticação. Registre grupos de rota em vez de identificadores. Não publique os bancos, arquivos de sessão ou capturas com dados reais.

## Backup e recuperação

1. Defina responsáveis, frequência e objetivos de perda máxima de dados e tempo de recuperação conforme a operação da academia. Antes de uma implantação, faça uma cópia consistente de cada base com ferramentas compatíveis. No piloto o PostgreSQL da API inclui arquivos e vídeos. O Keycloak mantém seus próprios dados. O [export do realm](https://www.keycloak.org/server/importExport) serve à configuração inicial e não substitui a cópia do banco do provedor.
2. Use uma conexão de backup de acesso restrito em um gerenciador de configuração do PostgreSQL. O exemplo utiliza nomes lógicos de serviço e um diretório protegido de acesso exclusivo, fora do Git. Use um arquivo novo por execução. [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html) cobre uma base por chamada. Guarde papéis e privilégios separadamente. Cifre as cópias, mantenha uma cópia independente e confira integridade e acesso de recuperação.
3. Mantenha fora das cópias as chaves do ambiente, inclusive `MP_TOKEN_KEY`, chaves de sessão e configurações do provedor. Registre a versão correspondente no cofre e restrinja o acesso. A recuperação do banco sem as chaves necessárias pode impedir a leitura dos dados de conexão de pagamentos.
4. Restaure em destino novo, inicialmente isolado da rede externa e com workers parados. Confira que o serviço de destino aponta para uma base vazia e distinta. O exemplo com [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) deixa a gestão de proprietário e permissões para o operador. Reaplique os privilégios mínimos correspondentes antes de abrir o tráfego.

```sh
pg_dump --format=custom --file=treinopp-piloto.dump --dbname="service=treinopp_leitura"
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --dbname="service=treinopp_recuperacao" treinopp-piloto.dump
```

5. Confira as versões de migração e os totais por academia. Verifique um arquivo, uma reserva, uma cobrança e as permissões de dois vínculos. Teste o login dos dois clientes em homologação. Reconcile pagamentos, filas e eventos posteriores ao ponto da cópia antes de habilitar integrações. Registre a duração da restauração e o intervalo de dados recuperado.

## Ativar e reverter

- Antes de liberar, use casos controlados em duas contas vendedoras de teste do [Mercado Pago](backend/internal/mercadopago/README.md). Confira conexão e desconexão, Pix e cartão disponíveis, pagamento aprovado e pendente, notificação repetida, reembolso e conciliação na academia correta. Só o fluxo online precisa de credenciais do gateway.
- Teste cadastro e recuperação por e-mail, login pelo Chrome do Android e navegador padrão do iOS, links de retorno, revogação, renovação, queda de rede, última vaga, gravação das séries, histórico e privacidade. Valide permissão, entrega e recebimento de [push](backend/internal/avisos/README.md) em aparelho configurado com as chaves do projeto. O [guia do Expo](https://docs.expo.dev/push-notifications/push-notifications-setup/) cobre a preparação nativa.
- O ambiente é novo. Oriente o gestor a cadastrar a academia, equipe e alunos, gerar os convites e revisar os planos. Oriente cada aluno a instalar a versão compatível, criar a conta com o e-mail do convite e validar a academia selecionada. O cadastro antigo e as cobranças históricas não são transferidos.
- Com aprovação específica, aplique primeiro migrações compatíveis, depois API e painel. Libere o app de forma gradual. Interrompa a expansão se houver isolamento incorreto, duplicidade de cobrança ou reserva, perda de acesso ou degradação sustentada. Registre horários e versões.
- Para reverter, pare a distribuição e as escritas afetadas, pause workers, mantenha os registros novos e volte à última versão compatível com o esquema e os clientes já instalados. Execute o piloto de novo antes de retomar. Se houver incompatibilidade, corrija com uma migração aditiva ou restaure em paralelo e reconcilie as escritas posteriores sob supervisão. Nunca execute a sequência de reversão do ensaio temporário em dados reais. Para a primeira implantação sem versão compatível anterior, mantenha a operação em manutenção até a recuperação validada.
