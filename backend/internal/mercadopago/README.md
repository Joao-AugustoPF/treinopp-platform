# Mercado Pago por academia

O administrador autoriza a conta vendedora por OAuth com PKCE. O aluno titular, a recepção e o administrador podem abrir o Checkout Pro de uma mensalidade em aberto. A preferência usa o token do vendedor, BRL e o valor da mensalidade no banco. Não há comissão configurada. Pix e cartões são favorecidos; a disponibilidade final depende da conta e do Mercado Pago. O retorno do navegador nunca dá baixa na mensalidade.

## Configuração

Configure no servidor, pelo gerenciador de segredos do ambiente:

- `MP_CLIENT_ID` e `MP_CLIENT_SECRET`: credenciais da aplicação marketplace.
- `MP_WEBHOOK_SECRET`: segredo de assinatura do webhook da aplicação.
- `MP_TOKEN_KEY`: 32 bytes aleatórios em Base64, exclusivos deste ambiente. Guarde a chave fora do banco e planeje a migração dos dados cifrados antes de trocá-la.
- `MP_PANEL_ORIGIN` e `MP_API_ORIGIN`: origens HTTPS públicas, sem caminho, consulta ou fragmento.
- `MP_MODE`: `sandbox` ou `live`, conforme o ambiente e as contas autorizadas. A API confere `live_mode` no pagamento consultado; use credenciais e contas de teste adequadas para sandbox.

Sem todos os valores a integração fica indisponível e a baixa manual continua funcionando. Com configuração completa, valores inválidos impedem a inicialização. Configure no Mercado Pago a URL de redirecionamento exata `MP_PANEL_ORIGIN/api/mercadopago/callback/`, habilite PKCE e configure notificações de pagamentos, contestações, autorizações de assinatura (`subscription_preapproval`) e parcelas (`subscription_authorized_payment`) para `MP_API_ORIGIN/mercadopago/webhook`.

O painel recebe `code` e `state` no callback, envia ambos à rota autenticada da academia e remove imediatamente os parâmetros da barra de endereço. Não registre a URL de callback, o código, o estado ou os tokens. O redirecionamento do checkout volta para `/financeiro?mercadopago=retorno`; consulte a API para obter a situação real.

## Rotas

- `GET /v1/academias/{id}/mercadopago`: disponibilidade e conexão; administrador.
- `POST /v1/academias/{id}/mercadopago/conectar`: URL de autorização; administrador.
- `POST /v1/academias/{id}/mercadopago/callback`: `{code,state}`; administrador que iniciou a autorização.
- `DELETE /v1/academias/{id}/mercadopago`: invalida estados e remove os tokens locais; administrador.
- `POST /v1/academias/{id}/mensalidades/{mensalidadeId}/checkout`: URL do checkout; aluno titular, administrador ou recepção.
- `GET /v1/academias/{id}/assinaturas/{assinaturaId}/recorrencia`: consulta a situação e tenta reconciliar parcelas pendentes. O administrador também pode descobrir parcelas sem notificação.
- `POST /v1/academias/{id}/assinaturas/{assinaturaId}/recorrencia`: inicia ou recupera a autorização mensal. Apenas o aluno titular e o administrador têm acesso. A resposta contém `situacao` e, enquanto pendente, pode conter `url` oficial para autorização.
- `DELETE /v1/academias/{id}/assinaturas/{assinaturaId}/recorrencia`: cancela no provedor e retorna 204 após confirmação. A mesma autorização de acesso se aplica.
- `POST /mercadopago/webhook`: assinatura HMAC e consulta autenticada ao provedor; não usa o token do usuário.

## Recorrência

O valor e a duração vêm da assinatura local. O e-mail do aluno é enviado ao provedor durante a criação e não é guardado na integração nem devolvido pela API. O aluno autoriza no site do Mercado Pago. O retorno do navegador não confirma autorização ou pagamento. A conexão OAuth determina o vendedor e o modo. O modo é conferido na pré-autorização quando informado e sempre no pagamento definitivo.

A reserva bloqueia a assinatura e delimita `primeira_competencia` e `ultima_competencia` inclusivas. Competências quitadas são ignoradas no início e interrompem o período se aparecerem depois. Um checkout avulso ainda válido impede a reserva. Enquanto a recorrência estiver aberta, novos checkouts avulsos das competências cobertas são recusados. A desconexão e a troca de vendedor ficam bloqueadas enquanto houver recorrência aberta.

A intenção é gravada antes da chamada. A marca `despachada` é persistida após obter o token e antes do POST. Uma falha anterior à marca permite nova tentativa e cancelamento local. Depois da marca, uma resposta incerta só é recuperada pela busca da referência. Se o provedor nunca recebeu a chamada, a intenção permanece pendente para análise operacional. O cancelamento remoto incerto fica em `cancelando` e pode ser repetido.

Os eventos `subscription_preapproval` e `subscription_authorized_payment` consultam os recursos autenticados. A parcela determina a competência pelo débito no fuso da academia. A baixa exige pagamento definitivo com vendedor, modo, referência, moeda, valor e forma conferidos. Estornos e reentregas preservam o histórico e não recriam baixas. Divergências permanecem pendentes para nova consulta administrativa. A API agenda a conciliação dos contratos por vendedor com busca paginada e leitura individual de cada parcela. `ReconciliarRecorrencia(ctx, db, academia, id)` usa o identificador local da intenção de cobrança. Cada reserva fica indisponível para outras réplicas por 30 minutos. `-uma-vez` executa uma rodada incluindo a fila fiscal.

Estados expiram em dez minutos e são consumidos uma única vez. Tokens e verificadores usam AES-GCM com dados associados ao modo, à academia e à finalidade. A renovação bloqueia a conexão para serializar a rotação. Conexões, estados OAuth e vínculo do vendedor são independentes por modo. Uma conta já usada em checkout permanece vinculada à academia naquele modo para conciliar seus pagamentos. Depois de desconectar, reconecte a mesma conta para receber atualizações pendentes. A desconexão remove o acesso local daquele modo e exige nova autorização para consultas futuras.

O banco de homologação deve ser separado do banco de produção. O modo sandbox exercita baixas e estornos completos nos dados financeiros do banco conectado. Use chaves e credenciais exclusivas de cada ambiente. A troca de modo não separa mensalidades e baixas manuais que já estejam no mesmo banco.

O link dura trinta minutos. O registro da tentativa precede o envio ao provedor; em caso de resposta incerta, a API procura a preferência pela referência e não repete a criação. Se a preferência não puder ser recuperada, aguarde a expiração para iniciar outra tentativa. Eventos repetidos incrementam o histórico. Divergências, baixa manual concorrente, contestação ainda não resolvida e estorno parcial são registrados como conflitos para análise. Estorno integral e contestação confirmada revertem somente a baixa online correspondente. O registro terminal impede que uma aprovação atrasada recrie a baixa do mesmo pagamento. Não há estorno remoto nesta integração.

O provedor simulado existe somente na compilação de QA com a tag `treinopp_qa`, aceita apenas uma porta de loopback e usa credenciais aleatórias por ensaio. O binário normal rejeita `MP_QA_PORT`.

Referências: [OAuth com PKCE](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-payments/additional-content/security/oauth/creation?scope=prod), [marketplace](https://www.mercadopago.com.br/developers/en/docs/checkout-pro-preferences/how-tos/integrate-marketplace), [preferências](https://www.mercadopago.com.br/developers/en/reference/online-payments/checkout-pro-preferences/create-preference/post), [assinatura de notificações](https://www.mercadopago.com.br/developers/en/docs/checkout-pro-preferences/additional-settings/optional-notifications).
