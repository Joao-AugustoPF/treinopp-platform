# Acesso

As rotas em `/v1/` exigem um token Bearer. A API verifica o token antes de consultar ou criar o usuário pela combinação de emissor e subject. Papéis e vínculos ativos vêm do PostgreSQL e são verificados por academia em cada operação.

## Configuração

Sem configuração de banco e OIDC, a API oferece somente a rota de saúde. Para habilitar a API privada, informe `DATABASE_URL`, `OIDC_ISSUER`, `OIDC_AUDIENCE` e exatamente uma das opções abaixo.

- `OIDC_PUBLIC_KEY_FILE` aponta para uma chave pública RSA PEM de pelo menos 2048 bits. Este modo aceita tokens RS256 com cabeçalho `typ=at+jwt`.
- `OIDC_JWKS_URL` aponta para o endpoint de chaves do realm. Para o Keycloak local, use o emissor `http://127.0.0.1:18981/realms/treinopp`, audiência `treinopp-api` e a URL `http://127.0.0.1:18981/realms/treinopp/protocol/openid-connect/certs`. Fora de loopback, use HTTPS.

No modo JWKS, a API aceita apenas RS256 com cabeçalho `typ=JWT`, `kid` conhecido, payload `typ=Bearer` e `azp` igual a `treinopp-web` ou `treinopp-app`. Em ambos os modos, assinatura, emissor, audiência, expiração e subject são obrigatórios. URLs de chaves recebidas no token são rejeitadas. O endpoint configurado não aceita redirecionamentos. A consulta tem limite de três segundos e o cache é renovado após cinco minutos ou quando surge um `kid` desconhecido, com intervalo mínimo de cinco segundos entre tentativas.

`GET /v1/me` retorna o ID local, nome e e-mail quando presentes nas claims verificadas, e os vínculos ativos com papéis e IDs opcionais de aluno e treinador na academia. `DELETE /v1/academias/{id}/vinculos/{usuarioId}` exige administrador ativo, impede a autorrevogação e serializa revogações para preservar um administrador ativo.

Os testes usam um servidor JWKS local e chaves temporárias. Não registre tokens, credenciais ou URLs com segredos.
