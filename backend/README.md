# TreinOPP · API Go

A [API](cmd/api) é um serviço HTTP modular. O [contrato](api/openapi.yaml) descreve `GET /healthz` e as operações autenticadas em `/v1`. O painel e o app fazem as chamadas de negócio à mesma API. A [base local](dev/README.md) começa sem dados de clientes. Cada academia ou personal recebe o [catálogo inicial de 708 exercícios](catalogo/README.md). Consulte as [etapas de integração](../PROXIMAS-ETAPAS.md).

O [guia operacional](INTEGRACOES.md) explica os dois processos Go, as variáveis de ambiente e os procedimentos de homologação. Para testar a [navegação do painel](dev/NAVEGACAO.md), use uma cópia local isolada.

## Ensaio completo

Use Go 1.25 ou superior, Node.js 22.14 ou superior com npm e Docker local com Compose. Execute em `backend/`. A instalação npm fica restrita à pasta `api/`.

```sh
npm --prefix api ci --ignore-scripts
go mod verify
go mod tidy -diff
go vet ./...
go test -count=1 ./...
go build ./...
node --test api/verificar.test.mjs api/contrato.test.mjs
node qa/testar.mjs
```

O [ensaio](qa/testar.mjs) compila a API e inicia um PostgreSQL 17.10 temporário em porta aleatória de `127.0.0.1` usando um projeto exclusivo do Compose. Não precisa de `DATABASE_URL` nem de conta externa. Aplique esse procedimento apenas em uma máquina de desenvolvimento com Docker local. A primeira execução pode baixar dependências e a imagem.

- [Banco](qa/banco.mjs) · Aplica as migrações em ordem, reverte todas e reaplica. Confere a criação das tabelas e remove apenas os recursos do projeto temporário. O [teste isolado da fundação](db/README.md) cobre especificamente a migração 001.
- [Servidor](qa/servidor.mjs) · Gera um par de chaves efêmero, inicia o executável em outra porta local e faz requisições reais. A chave privada fica em memória. O executável e o PEM público ficam em pasta temporária.
- [Acesso](qa/acesso.mjs) · Verifica tokens inválidos, papéis, convite de uso único, revogação, isolamento por academia, contatos omitidos para alunos e 23 cadastros paginados. A recepção entra por um convite da equipe. O [ensaio de equipe](qa/equipe.mjs) disputa um convite e verifica vínculo duplo, revogação e reservas próprias.
- [Operação](qa/operacao.mjs) · Disputa a mesma cobrança, a baixa, a última vaga e o horário do treinador. Verifica estorno, reenvio, cancelamento, presença, cópia do treino, séries e reversão de edição inválida.
- [Contrato](api/README.md) · Confere os códigos e corpos das respostas privadas e os corpos previstos para pedidos bem-sucedidos. Cada operação precisa ter um caso de sucesso.

### Ferramentas locais no Windows

Na máquina em que foi feita a revisão, Go 1.27.5 e Node 22.14.0 estão sob `%LOCALAPPDATA%\treinopp-tools`. Se precisar dessas cópias, o PowerShell abaixo seleciona as versões apenas na sessão atual. Em outra máquina, basta que as ferramentas compatíveis estejam no `PATH`.

```powershell
$tools = Join-Path $env:LOCALAPPDATA 'treinopp-tools'
$env:Path = (Join-Path $tools 'go1.27.5\go\bin') + ';' + (Join-Path $tools 'node-v22.14.0-win-x64') + ';' + $env:Path
go version
node --version
```

## Executar o servidor

Em `backend/`, use `go run ./cmd/api`. A API escuta em `127.0.0.1:8080` por padrão. A variável `PORT` aceita de 1 a 65535. Em outro terminal, consulte `GET http://127.0.0.1:8080/healthz`. Use Ctrl+C para encerrar. Sem a configuração privada, só a rota de saúde está disponível. Uma resposta de saúde confirma que o processo está ativo.

Para habilitar `/v1`, prepare **uma base nova** de PostgreSQL com a extensão `btree_gist` disponível. Execute `go run ./cmd/migrate up` e `go run ./cmd/migrate status` conforme o [guia de migrações](db/README.md). Reserve as reversões e o descarte de volumes para os ensaios isolados.

| Variável | Conteúdo |
| --- | --- |
| `DATABASE_URL` | Conexão PostgreSQL com o esquema já aplicado. |
| `OIDC_ISSUER` | Emissor esperado do token de acesso. |
| `OIDC_AUDIENCE` | Audiência esperada pela API. |
| `OIDC_PUBLIC_KEY_FILE` | Caminho do PEM público RSA do emissor, com pelo menos 2048 bits. |
| `OIDC_JWKS_URL` | Endereço fixo de chaves públicas do Keycloak, em alternativa ao PEM. |

Use banco, emissor, audiência e exatamente uma das duas fontes de chaves. Veja as [regras de autenticação](internal/acesso/README.md) e os [convites de equipe](internal/acesso/equipe.md). O par emissor e sujeito identifica a conta local. Os vínculos e papéis são lidos do banco. Mantenha segredos fora do repositório.

### Testar com o Keycloak local

O [ambiente de desenvolvimento](dev/README.md) mantém uma base própria de PostgreSQL, o Keycloak e o Mailpit. Na pasta `backend/`, execute estas linhas no PowerShell.

```powershell
node dev/ambiente.mjs up
node dev/api.mjs
```

O segundo comando aplica migrações pendentes e inicia a API em `http://127.0.0.1:18980`. Para atendimento, execute também `node dev/api.mjs mensagens` em outro terminal. O serviço de mensagens local usa a porta 18985. Em outro terminal em `backend/`, o ensaio abaixo cria um usuário fictício local e testa a ativação pelo e-mail, o login dos dois clientes, a renovação e a recuperação de senha. O teste intercepta o retorno web do provedor para verificar o protocolo sem iniciar o painel.

```powershell
Set-Location qa/navegador
npm.cmd ci --ignore-scripts
npm.cmd exec -- playwright install chromium
npm.cmd run identidade
Set-Location ../..
```

## Módulos

| Domínio | Responsabilidades |
| --- | --- |
| [Acesso](internal/acesso) | Conta, vínculos, verificação de token e revogação. |
| [Cadastro](internal/cadastro) e [catálogo](internal/catalogo) | Academias, alunos, convites, treinadores e exercícios. |
| [Financeiro](internal/financeiro/README.md) | Planos, assinaturas, mensalidades, baixa manual integral e estorno. A [integração Mercado Pago](internal/mercadopago/README.md) vincula a conta vendedora da academia ou do personal e concilia as cobranças recorrentes. |
| [Acompanhamento](internal/acompanhamento) | Inatividade, notas individuais, responsável e retornos. |
| [Caixa](internal/caixa) e [fiscal](internal/fiscal) | Despesas, saldos mensais, elegibilidade e emissão nacional de NFS-e. |
| [IA](internal/ia) | Provedor, cota diária, liberação gradual de respostas e prévia de treino. |
| [Atendimento](internal/whatsapp) | Números, equipe, fila, mensagens, histórico, respostas rápidas, consentimento e automações. |
| [Agenda](internal/agenda/README.md) | Aulas, disponibilidade, reserva, cancelamento e presença. |
| [Treinos](internal/treinos/README.md) | Modelos, atribuições, séries e agendamento de avaliações. |
| [Arquivos](internal/arquivos/README.md) | Imagens e vídeos privados, autorização, links temporários e leitura parcial. |
| [Avisos](internal/avisos/README.md) | Notificações individuais, totais por filtro, dispositivos e rotina de entrega. |
| [Comunidade](internal/social) | Perfis, preferências, feed, curtidas e progresso do aluno. |

## Operação

O [roteiro de homologação](../HOMOLOGACAO.md) explica os ensaios de carga e restauração, prontidão, logs e testes de interface. O servidor sem banco serve apenas à verificação do processo. Para usar os clientes, inicie o ambiente de desenvolvimento com a API configurada. O painel e o app não dependem do Appwrite.
