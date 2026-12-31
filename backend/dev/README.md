# Identidade local

O ambiente usa Docker Linux, Compose e Node.js 22. Execute em `backend/`.

```powershell
node dev/ambiente.mjs up
node dev/ambiente.mjs check
node --test dev/ambiente.test.mjs
node --test dev/oidc.integracao.mjs
node dev/ambiente.mjs down
```

`up` cria as credenciais locais na primeira execução, sobe o projeto `treinopp-local` e grava `dev/.local/api.env`. O arquivo contém a conexão da API e os endereços OIDC. O comando não inicia a API nem executa migrações. `down` remove os contêineres e a rede do projeto, preservando os volumes do PostgreSQL e do Mailpit. Os dados e as chaves do Keycloak ficam no banco persistente.

O script aceita apenas um daemon Linux local e verifica a identificação dos recursos do projeto antes de agir. A rede usa `10.218.52.0/24`. Para escolher outra rede livre, defina `$env:TREINOPP_SUBNET` antes de subir e mantenha o mesmo valor nas próximas operações. Use `down` antes de mudar a subnet. Não apague `dev/.local/compose.env` enquanto houver dados nos volumes.

| Serviço | Endereço |
| --- | --- |
| Keycloak | http://127.0.0.1:18981 |
| Emissor | http://127.0.0.1:18981/realms/treinopp |
| PostgreSQL | 127.0.0.1:18983 |
| Mailpit | http://127.0.0.1:18984 |
| API | http://127.0.0.1:18980 |
| Serviço de mensagens | http://127.0.0.1:18985 |
| Painel | http://127.0.0.1:8082 |

Com a infraestrutura ativa, na raiz do repositório execute `node backend/dev/api.mjs`. Aguarde a aplicação das migrações e confira [a saúde do processo](http://127.0.0.1:18980/healthz). Em outros terminais, inicie `node backend/dev/api.mjs mensagens` e `npm run dev`. Abra [o painel](http://127.0.0.1:8082/). Consulte o [guia de integrações](../INTEGRACOES.md) e as [medições das rotas](NAVEGACAO.md).

O comando de migração lê toda a sequência antes de executá-la. O leitor recusa barras invertidas em literais SQL. Para um sinal de mais literal na expressão de telefone, use `[+]`. Antes de aplicar uma migração nova, rode `go test -count=1 ./internal/migracoes` em `backend/`. Preserve as migrações aplicadas e seus checksums.

O administrador local está em `dev/.local/compose.env`. Consulte o arquivo apenas na máquina de desenvolvimento. As contas de teste devem usar endereços fictícios. O cadastro envia a confirmação ao Mailpit, onde é possível abrir a mensagem e seguir o link. A opção de senha esquecida do Keycloak também envia a recuperação ao Mailpit.

O realm é importado apenas quando ainda não existe. Em instalações existentes, `up` monta o [tema TreinOPP](../../operacao/tema) em modo de leitura e sincroniza o nome, o tema e os idiomas de login. Preserva os idiomas extras, as contas e os clientes. As demais alterações no JSON não substituem o realm persistido.

Os testes em `oidc.integracao.mjs` exigem a pilha em execução. Verificam a descoberta, o carregamento do tema nos dois clientes e a recusa de fluxos sem PKCE ou com senha direta.

## Renovar uma chave de desenvolvimento

Na administração do realm `treinopp`, abra **Realm settings → Keys → Providers**. Adicione um provedor `rsa-generated` com prioridade superior à chave de assinatura atual. Confira a nova chave RSA no endpoint `/realms/treinopp/protocol/openid-connect/certs` e valide um novo login. Mantenha a chave anterior disponível para verificação até os tokens emitidos com ela expirarem. A API consulta o JWKS para reconhecer o novo `kid`. A renovação não exige apagar o banco.
