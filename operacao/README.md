# TreinOPP · Primeiro piloto

Veja o [resultado dos testes e as pendências da versão](VALIDACAO.md).

O acesso à gestão é liberado manualmente, uma criação por conta e por tipo. O cadastro do aluno depende de convite. Nenhuma cobrança de assinatura do TreinOPP é iniciada nesta instalação. As mensalidades dos alunos continuam com as regras do espaço.

## Ensaiar as imagens antes de publicar

Use Node 22 e Docker Compose com suporte a `!reset`. Rode na raiz do painel. A imagem do painel usa a saída `standalone` do Next.js. O desenvolvimento local continua com os mesmos comandos.

```sh
npm --prefix backend/qa/navegador ci --ignore-scripts
docker build -f operacao/Dockerfile --target servidor -t treinopp-servidor:ensaio .
docker build -f operacao/Dockerfile --target painel -t treinopp-painel:ensaio .
docker pull postgres:17.10-alpine
docker pull quay.io/keycloak/keycloak:26.8.4
docker pull caddy:2.10-alpine
docker pull node:22-alpine
docker pull axllent/mailpit:v1.27.8
docker pull mcr.microsoft.com/playwright:v1.58.2-noble
node operacao/ensaio.mjs ensaio
```

O último comando recebe a etiqueta comum às duas imagens locais. Ele prepara um projeto temporário, verifica a ausência de portas públicas, inicia o PostgreSQL e aplica as migrações. O cadastro usa o Keycloak com e-mails retidos no Mailpit. O Chromium percorre a criação de academia e de personal e aguarda a liberação pelo comando do operador. O ensaio usa uma autoridade de certificados descartável, sem mudar a confiança do computador. Ao encerrar, remove apenas os volumes e arquivos do ensaio. As imagens permanecem no Docker.

Para guardar uma prévia das telas vazias de login e cadastro, defina `TREINOPP_CAPTURAS` com o caminho de uma nova pasta antes de iniciar o ensaio. Os arquivos existentes são preservados.

## Piloto no Dokploy

Use o projeto TreinOPP, ambiente production, repositório `Joao-AugustoPF/treinopp-platform`, branch `release/piloto-v1`. O painel, a API e o login usam a mesma revisão. O app do aluno fica em `Joao-AugustoPF/treinup-app` e só vai às lojas após homologação.

1. Depois de construir as duas imagens, rode `node operacao/ensaio.mjs ensaio --dokploy --fechado --reimplantar`. Repita sem `--fechado` para testar o cadastro com e-mail local. O ensaio simula a terminação TLS do Traefik, testa os três endereços e exige que o acesso público à administração do Keycloak responda 404. Não usa a rede externa do servidor.
2. Defina `PAINEL_HOST=painel.treinopp.com`, `API_HOST=api.treinopp.com` e `LOGIN_HOST=login.treinopp.com`. Para a primeira instalação sem SMTP, defina **`TREINOPP_CADASTRO=fechado`** antes de gerar a configuração. O Keycloak mantém a verificação de e-mail, sem permitir novos cadastros ou recuperação de senha. Não há contas de teste. A primeira instalação aberta exige os cinco parâmetros SMTP descritos abaixo.
3. Para uma instalação fechada nova, informe apenas essas quatro variáveis no ambiente do Compose. O serviço `preparar` gera as credenciais uma vez no servidor, sem rede. Cada processo lê apenas os volumes privados que usa. Guarde uma cópia protegida do banco e dos seis volumes `chave-*` juntos. Nos próximos deploys preserve o projeto, os volumes e os nomes dos serviços. Se houver um conjunto incompleto, restaure-o antes de prosseguir.
4. No serviço Docker Compose, selecione o GitHub acima e o caminho `./operacao/dokploy.yaml`. Use Compose com suporte a `configs.content`. Configure `VERSAO` com a revisão do código. Deixe a implantação automática desligada durante a homologação. Se já houver um ambiente gerado com `node operacao/preparar.mjs /srv/treinopp-privado --dokploy`, mantenha o `.env.dokploy` inteiro sob acesso restrito. Essa modalidade permite instalar com SMTP. Nunca imprima a configuração expandida nos logs.
5. No Dokploy, associe os três domínios HTTPS ao serviço **entrada-treinopp**, porta interna **8085**, caminho `/`, mantendo o Host original. Restrinja a rede `dokploy-network` a essa entrada. O Traefik termina TLS. Mantenha o certificado de origem válido e a verificação estrita do Cloudflare. Preserve o acesso administrativo de `internal.treinopp.com`. Confira que a API, o painel e o Keycloak não estão publicados diretamente.
6. Confira as migrações e execute `node operacao/verificar.mjs` com os três hosts e o modo de cadastro no ambiente. O teste consulta os dois clientes diretamente no Keycloak, sem preencher dados nem enviar e-mails. A configuração de cadastro do painel precisa coincidir com a do realm.

### Conferir uma atualização local

O ensaio fechado usa apenas as variáveis públicas do arquivo de domínios e testa a geração automática de credenciais no servidor. O ensaio aberto usa o arquivo privado gerado para QA e o Mailpit. Ambos descartam as variáveis homônimas da máquina.

Com `--reimplantar`, o navegador fica aberto durante a recriação dos serviços do piloto com as mesmas imagens e os volumes de teste. A verificação compara a identidade do banco, as migrações aplicadas, as contas, os vínculos e o realm. Depois repete os testes HTTPS e recarrega as telas. No modo aberto, a academia e o personal precisam retomar o painel sem refazer o login. Esse ensaio não substitui o teste de uma migração entre duas versões nem a restauração de um backup.

### Primeira academia em uma instalação fechada

O perfil opcional `primeira-academia` serve exclusivamente para a primeira conta, com titularidade do e-mail já confirmada pelo operador. Não use para convites, contas adicionais ou recuperação. O comando exige que a base da aplicação e o realm do piloto estejam vazios. Ele gera uma senha temporária, exige troca no primeiro login e consome uma liberação de academia. O vínculo de administrador fica restrito ao espaço criado. Não cria alunos nem envia mensagens.

1. Confira o destinatário e guarde a chave privada no computador dele. Use um par RSA exclusivo de pelo menos 3072 bits. Somente a chave pública em DER SPKI, codificada em Base64, vai para `GESTOR_CHAVE_PUBLICA`.
2. Com `TREINOPP_CADASTRO=fechado`, informe também `GESTOR_EMAIL`, `GESTOR_NOME` (nome e sobrenome) e `ACADEMIA_NOME`. Ative `COMPOSE_PROFILES=primeira-academia` para uma única implantação. O serviço de uso único roda na rede privada e lê as credenciais locais do banco e do Keycloak. Não há rota HTTP de provisionamento.
3. Confira a saída zero, o vínculo e a quantidade de exercícios. A entrega cifrada é Base64 de RSA-OAEP com SHA-256. Abra somente no computador do destinatário. Se a criação for interrompida entre o Keycloak e o banco, confira a identidade no acesso privado antes de prosseguir. Nunca substitua uma conta existente.
4. Retire o perfil e os quatro valores do ambiente e reimplante. Preserve todos os volumes do piloto. Oriente a troca da senha na primeira entrada e o descarte do arquivo de acesso.

Para testar em Docker local, construa também o alvo `primeira` como `treinopp-primeira:ensaio`. Rode `node operacao/ensaio.mjs ensaio --dokploy --fechado --primeira-academia`. O Chromium testa a troca da senha e o painel do primeiro administrador. A segunda tentativa de provisionamento precisa falhar.

### Abrir o cadastro depois da homologação fechada

No administrador privado do Keycloak, configure e valide a entrega SMTP no realm `treinopp`. Somente quando a abertura for autorizada habilite registro e recuperação de senha, mantendo confirmação de e-mail. Atualize `TREINOPP_CADASTRO=aberto` nas variáveis do painel e em `dominios.env`. Reimplante e repita a verificação. O importador ignora realms existentes. Não recrie o banco, as chaves ou o realm para mudar essa opção.

Com uma conta de teste, valide entrega, recuperação de senha e a liberação manual. Após conferir o titular, use `docker compose run --rm operador liberar NUMERO academia` ou troque o último argumento por `personal` no projeto Compose do piloto. A cobrança da plataforma permanece manual.

### Cenário exclusivo da TreinOPP Demo

A carga é opcional e fica desligada nas implantações normais. Serve apenas para a primeira academia do piloto fechado, com nome exato `TreinOPP Demo`, administrador original e catálogo MoveKit. A operação recusa nomes ambíguos, outros vínculos, cadastros preexistentes e canais ativos de WhatsApp, Mercado Pago ou emissão fiscal. Mantenha essa academia separada da operação real.

- Ensaie com `node operacao/ensaio.mjs ensaio --dokploy --fechado --primeira-academia --demonstracao` usando as imagens locais da seção anterior. Os testes de conflito e isolamento usam apenas o banco descartável.
- Para a carga autorizada, use `COMPOSE_PROFILES=demonstracao` e `DEMO_CONFIRMAR=TreinOPP Demo` em uma implantação com cadastro fechado. O serviço usa somente a rede privada e a credencial do banco da API. Não combine com o perfil de criação de conta.
- Confira a saída zero e `DEMO_OK` nos logs de `demonstracao`. Remova as duas variáveis e reimplante normalmente. Uma repetição retorna `DEMO_EXISTENTE` sem alterar os dados. A referência é a despesa com chave `demo-v1-0-1`, preservada mesmo em caso de cancelamento.

Os contatos não recebem convites. Os pagamentos e despesas são lançamentos simulados e entram nos totais dessa academia. A agenda cobre duas semanas anteriores e quatro seguintes à carga, no fuso de São Paulo. Não há renovação automática do cenário.

#### Mídias da academia de demonstração

Após a carga inicial, o mesmo perfil aceita `DEMO_CONFIRMAR=TreinOPP Demo - midias`. Esse modo exige a amostra já cadastrada e recusa outros membros e integrações ativas. O cliente lê os arquivos de `demonstracao/midia` sem depender de downloads no servidor. Confira `MIDIAS_OK` e a saída zero. Retire as duas variáveis e reimplante.

Em uma Demo anterior à migração 056 que já tenha o aluno de revisão, use `COMPOSE_PROFILES=demonstracao` e `DEMO_CONFIRMAR=TreinOPP Demo - fotos da agenda` por uma implantação autorizada. Confira a saída zero e `FOTOS_AGENDA_OK novas=N`. Remova as duas variáveis e reimplante. A operação só libera os quatro retratos originais ativos e ignora cadastros editados após a carga das fotos. A academia pode retirar a permissão na edição do treinador. Uma nova execução preserva essa escolha.

A transação preenche fotos vazias, capa, marca institucional no perfil social, três publicações internas sem notificação e vídeos de 30 exercícios. Só as fichas originais ainda intactas recebem as referências de vídeo. A identidade do Keycloak, as preferências e as fotos existentes são preservadas. O prefixo de chave `demo-v1-midia-` identifica o lote. Enquanto houver arquivos desse lote, repetir a operação retorna `MIDIAS_EXISTENTES` sem repor fotos removidas.

Os arquivos da academia são servidos pela API de mídia privada. Os retratos são sintéticos. Somente as capas padrão e ilustrações públicas de catálogo ficam em `public/`. As fontes e licenças estão em [créditos](../public/creditos.txt). O ensaio da seção anterior também testa as mídias, o isolamento e a preservação de uma foto existente.

#### Comunidade da demonstração

Depois das mídias e do histórico do aluno de revisão, use `COMPOSE_PROFILES=demonstracao` e `DEMO_CONFIRMAR=TreinOPP Demo - comunidade` em uma implantação do piloto fechado. A carga exige a migração 055. Confira a saída zero e `COMUNIDADE_DEMO_OK`. Remova as duas variáveis e reimplante sem o perfil.

A carga cria seis perfis sociais fictícios sem login e cinco publicações. Com as três publicações originais intactas, o mural terá 30 curtidas e 19 comentários. Só o aluno de revisão recebe os dois avisos de exemplo na caixa interna, com o envio aos aparelhos suprimido. O resultado `COMUNIDADE_DEMO_EXISTENTE` indica uma repetição sem escrita. Isso preserva exclusões e leituras posteriores.

## Instalar em um servidor novo

Este roteiro é uma opção para Linux com Docker Compose, Node 22 e três nomes DNS. O Caddy atende às portas públicas 80 e 443. A API e a mensageria compartilham a rede do proxy por loopback. PostgreSQL usa bases separadas para o TreinOPP e o Keycloak. A administração do Keycloak fica fora do proxy público.

1. Em uma cópia revisada do projeto, aponte os três nomes para o servidor e confira a resolução DNS. Reserve o diretório privado do serviço fora de qualquer repositório. O exemplo pressupõe que `/srv` já exista e pertença ao operador ou que ele possa criar a pasta.
2. Na raiz do painel, informe no ambiente do processo `PAINEL_HOST`, `API_HOST` e `LOGIN_HOST`. Use só nomes DNS em minúsculas. Configure os dados do remetente em `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USER` e `SMTP_PASSWORD` pelo gerenciador de segredos. O gerador aceita 587 com STARTTLS ou 465 com TLS. O cadastro usa confirmação de e-mail e a recuperação depende do SMTP.
3. Gere a configuração **uma vez**. A pasta precisa ser nova. Guarde uma cópia protegida e separada das cópias do banco.

```sh
export TREINOPP_CONFIG=/srv/treinopp-privado
node operacao/preparar.mjs "$TREINOPP_CONFIG"
```

A pasta contém senhas, a configuração do login, a chave da sessão e as chaves de IA e de certificado fiscal. A importação do realm só se aplica à primeira criação. Em instalações existentes, preserve as credenciais e atualize os parâmetros pelo administrador do Keycloak. O arquivo de importação contém a configuração SMTP. Restrinja a pasta ao operador e permita ao processo do Keycloak ler o arquivo montado. Não envie a pasta ao Git, ao aplicativo ou ao suporte.

O tema de login `treinopp` usa os formulários do Keycloak, o símbolo do painel e uma cópia local da fonte Inter com sua licença. Para aplicar a marca em uma instalação existente, mantenha a montagem de `operacao/tema` e selecione esse tema de login nas configurações do realm. Preserve os clientes e cadastros.

A [foto de Shan A. Rajpoot](https://unsplash.com/photos/man-working-out-at-a-gym-back-turned-QkK7NtsPrJM) segue a [licença do Unsplash](https://unsplash.com/license). Os quatro ícones [Solar de 480 Design](https://www.figma.com/community/file/1166831539721848736) vêm do catálogo local do painel sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com cores aplicadas pelo CSS.

Ao atualizar o Keycloak, compare [register.ftl](tema/login/register.ftl) com `keycloak.v2/login/register.ftl` da nova imagem. A adaptação do [modelo 26.8.4](tema/Keycloak-LICENSE.txt) condiciona o validador à presença da senha. Teste o cadastro que solicita a senha após a confirmação do e-mail e retire a cópia quando o tema original tratar esse caso.

4. Escolha um identificador de versão para imagens do código revisado. Em um checkout limpo, use o identificador do commit. Em cada sessão de operação, reponha as duas variáveis de implantação e a função abaixo. Ela carrega só os nomes públicos para interpolar o Compose.

```sh
export TREINOPP_CONFIG=/srv/treinopp-privado
export VERSAO="$(git rev-parse --short=12 HEAD)"
treinopp() {
  docker compose --env-file "$TREINOPP_CONFIG/dominios.env" -f operacao/compose.yaml "$@"
}
treinopp config --quiet
treinopp build migrar painel
treinopp up -d --wait --wait-timeout 240
treinopp ps -a
node --env-file="$TREINOPP_CONFIG/dominios.env" operacao/verificar.mjs
```

O processo `migrar` deve encerrar com código zero. A verificação consulta prontidão, autenticação, descoberta OIDC, retornos do login e cadastro e as duas páginas públicas de privacidade. Repita depois da emissão dos certificados HTTPS. Caso falhe, identifique o serviço indisponível antes de abrir o acesso. Não publique logs com URLs de autenticação, conteúdo de requisições ou informações dos alunos.

5. Crie uma conta de teste pelo painel. Confirme a entrega do e-mail, a nova senha e o acesso nas duas plataformas. Libere uma criação como descrito abaixo. Valide aluno, convite, plano, treino, triagem e reserva, incluindo uma segunda conta sem acesso ao espaço. Confira o relógio e o fuso da unidade.
6. No Expo, use apenas os dois valores de `aluno.env` no ambiente correspondente. Confira `com.treinopp.app`, `treinopp://auth/callback`, a assinatura e os retornos nos dois sistemas. Teste em aparelhos físicos antes de submeter às lojas.

## Liberar uma academia ou personal

Peça à pessoa que confirme o e-mail e envie o número exibido pelo painel. Confira o titular pelo canal de atendimento. Não peça a senha. Substitua `NUMERO` pelo número da conta. Execute **um** comando conforme o tipo solicitado.

```sh
treinopp run --rm operador liberar NUMERO academia
treinopp run --rm operador liberar NUMERO personal
```

A pessoa toca em **Verificar liberação** e depois em **Criar espaço**. Uma nova unidade exige outra liberação. Para cancelar apenas uma permissão ainda disponível, use `treinopp run --rm operador revogar NUMERO academia` ou troque o tipo por `personal`. Isso preserva os espaços criados, convites e membros ativos.

## Atender pedidos de exclusão

O pedido pertence à conta inteira. O aluno vê um protocolo e pode cancelar enquanto aguarda. A fila exige acompanhamento do operador, inclusive para pessoas sem vínculo. Em terminal privado, consulte os pedidos abertos.

```sh
treinopp exec -T db psql -U treinopp_api -d treinopp -c 'SELECT id, usuario_id, solicitado_em FROM pedidos_exclusao_conta WHERE cancelado_em IS NULL AND concluido_em IS NULL ORDER BY solicitado_em'
```

Confira o protocolo e a identidade no ambiente restrito. Antes de qualquer exclusão, verifique se houve cancelamento, se há outros espaços, se o solicitante é o único gestor e quais registros estão sujeitos a retenção. As ações sobre a identidade, as mídias e os dados de cada espaço são manuais. Registre a conclusão em `concluido_em` apenas após tratar o pedido e confirmar o resultado. A criação do protocolo não elimina a conta, não encerra a sessão nem cancela mensalidades.

## Ativar integrações e atualizar a versão

- Por padrão não há credenciais externas de pagamento, emissão fiscal, mensageria ou IA. Use as orientações de [integrações](../backend/INTEGRACOES.md) e [pagamentos](../backend/internal/mercadopago/README.md). Separe as variáveis de cada processo em `api.env` e `mensagens.env`. Faça a homologação de cada provedor antes de ativá-lo.
- A API atualiza os avisos internos a cada minuto mesmo com o perfil `push` desligado. A entrega por Expo exige a configuração nos aplicativos, a aprovação do envio, o perfil e `AVISOS_EXPO_HABILITADO=true`. Confira os recebimentos e a fila de destinatários de teste antes de abrir a distribuição.
- Antes de atualizar, faça e restaure uma cópia das duas bases em ambiente separado. Siga o [roteiro de homologação e recuperação](../HOMOLOGACAO.md). Registre as versões dos dois projetos e das imagens, a versão da migração e a data do ensaio. Preserve volumes e chaves. Mantenha as imagens anteriores. Reverta o código apenas quando compatível com o banco atual. Se precisar restaurar dados, use uma base separada e reconcilie o que ocorreu após a cópia.

### Acesso de revisão do app do aluno

O perfil opcional `revisao-apple` roda uma única vez na rede privada da TreinOPP Demo. Ele exige piloto fechado, base de demonstração instalada com um único vínculo administrativo, modelo de adaptação, treinador da amostra e integrações de cobrança, fiscal e WhatsApp inativas. A execução recusa duplicatas e não modifica contas existentes. A ficha do novo aluno não inclui assinatura, mensalidade nem permissão para criar espaços.

Com a operação autorizada, use uma chave de entrega exclusiva no mesmo formato da primeira academia. Informe apenas a parte pública em `REVISAO_CHAVE_PUBLICA`. Use `DEMO_CONFIRMAR=TreinOPP Demo - revisao Apple` e `COMPOSE_PROFILES=revisao-apple` por uma implantação. Exija o código de saída zero e `REVISAO_OK`. A senha de revisão usa entrega cifrada e não exige troca no primeiro acesso. Se houver uma entrega sem o marcador de sucesso, confira o vínculo antes de qualquer outra operação. Remova as três variáveis e reimplante normalmente. Mantenha o acesso de revisão separado do administrador e suspenda o vínculo quando ele deixar de ser necessário.

Para preencher somente a ficha do aluno de revisão já criado, use `COMPOSE_PROFILES=demonstracao` e `DEMO_CONFIRMAR=TreinOPP Demo - aluno` por uma implantação. Exija `ALUNO_DEMO_OK` e saída zero, remova as duas variáveis e reimplante normalmente. A carga é transacional, aceita apenas os dois vínculos previstos e recusa integrações ativas e parcelas preexistentes. Repetir após sucesso devolve `ALUNO_DEMO_EXISTENTE`.

A amostra acrescenta histórico físico, treinos, agenda e quatro parcelas fictícias com baixa manual até o mês corrente. Esses valores aparecem no caixa de demonstração. Não há transação externa. Para testes após a virada do mês, confira a próxima competência segundo a regra do espaço. Não use credenciais reais de cobrança na academia de demonstração.

O ensaio com `--dokploy --fechado --primeira-academia --demonstracao` verifica o login no Keycloak, o isolamento do aluno, a repetição da carga, o histórico no app via API, a configuração das regras e a página de suporte em 390 e 1440 px.
