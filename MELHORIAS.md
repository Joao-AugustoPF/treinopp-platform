# TreinOPP · Revisão do código e plano de modernização

**Base da revisão em 22/12/2026 (UTC)** · [main em e8a66f3](https://github.com/Joao-AugustoPF/treinopp-platform/tree/e8a66f343409af6736b891a2f5d850cb0d4c72e0) · [staging em c26dc48](https://github.com/Joao-AugustoPF/treinopp-platform/tree/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8) · [Diferenças entre as versões](https://github.com/Joao-AugustoPF/treinopp-platform/compare/e8a66f3...c26dc48)

## Por onde começar

**Decisão de escopo.** Somente a API e o banco começam do zero. Manter o painel real na raiz, inclusive [dashboard](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/sections/overview/app/view/overview-app-view.tsx), [navegação](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/layouts/dashboard), [tema](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/theme) e componentes. Migrar os adaptadores por funcionalidade e verificar a mesma experiência antes e depois. O [fluxo dos agentes](.agents/README.md) define os lotes paralelos, a revisão individual e o teste de integração.

**Estado atual do checkout** · A [API em Go](backend/README.md) atende o painel e o Expo. O Appwrite foi retirado dos dois. A [arquitetura atual](ARQUITETURA.md) descreve o fluxo de acesso e a persistência. O [plano com os testes de cada lote](PROXIMAS-ETAPAS.md) mantém o histórico de revisão.

| Prioridade da revisão | Resultado no código atual | Próxima verificação |
| --- | --- | --- |
| P0 · Identidade e acesso | Keycloak em Docker, papéis e vínculos por academia, autorização na API e isolamento de cache | Repetir o piloto com contas novas e conferir o provedor de produção |
| P1 · Aulas e pagamentos | Controle de vagas no PostgreSQL, baixa manual, checkout por vendedor e conciliação idempotente | Usar contas de homologação próprias e conferir estorno e reentrega externos |
| P1 · Painel | Next 16, React 19, MUI e MUI X 9, tipos estritos, ícones locais, remoção de exemplos e de SDKs obsoletos | Repetir o teste de interface ao alterar layout, grade, tema ou sessão |
| P2 · Operação | [708 exercícios em português](backend/catalogo/README.md) em toda academia nova, treinos, séries, agenda, mídia privada, métricas, comunidade e avisos | Completar homologação nativa de dispositivos, push e navegador padrão |

### Diagnóstico original e sequência proposta à época

Os exemplos abaixo descrevem as revisões antigas e orientam a reconstrução. Os comandos de diagnóstico, permissões e erros dos SDKs documentam o ponto de partida. O novo sistema começa com banco vazio. Nenhum dado do ambiente antigo precisa ser importado ou excluído.

| Ordem | Trabalho | Resultado esperado |
| --- | --- | --- |
| P0 · fundação | Definir contrato da API, autenticação, vínculos por academia e banco novo. Conter acessos indevidos no legado se ainda estiver em operação. | Duas academias de teste isoladas, sessão revogável e nenhuma credencial privilegiada nos clientes. |
| P1 · primeiro fluxo | A recepção cadastra o aluno, cria uma aula e acompanha a reserva feita pelo celular. | O painel e o app exibem o mesmo estado. Apenas um aluno consegue reservar a última vaga. |
| P1 · plataforma | Sair do Next 14, atualizar React e preparar a transição de MUI. | Build reproduzível numa linha com suporte, sem misturar atualização de bibliotecas com mudança de regras. |
| P2 · depois do piloto | Implementar planos, mensalidades, agenda, avaliações e treinos. Substituir os demais serviços do Appwrite e retirar as demonstrações. | Ambos os clientes funcionam sem o ambiente antigo. |

**Atalhos** · [Backend e aplicativo](ARQUITETURA.md) · [Diagnóstico](#diagnóstico) · [Acesso e dados](#acesso-e-dados) · [Falhas funcionais](#falhas-funcionais) · [Arquitetura proposta](#arquitetura-proposta) · [React e MUI](#react-e-mui) · [Integração da staging](#integração-da-staging) · [Plano de execução](#plano-de-execução)

## Diagnóstico

O clone contém o histórico completo disponível no GitHub. A `main` tem 2.105 arquivos versionados. A `staging` tem 2.223 e está três commits à frente, com 314 arquivos alterados. A última mudança da `main` é de 30/06/2025 e a da `staging` é de 04/08/2025. Aproveitar da `staging` as funcionalidades úteis ao produto e revisar os contratos antes de reutilizar código. A branch padrão é a referência dos caminhos locais abaixo. Os links de `staging` apontam para a revisão analisada.

### O que foi medido

| Verificação | `main` | `staging` |
| --- | ---: | ---: |
| Arquivos TypeScript e TSX em `src` | 945 | 1.048 |
| Páginas e arquivos `route.ts` | 33 e 45 | 37 e 55 |
| Funções HTTP identificadas nas rotas | 99 | 123 |
| `any` explícitos no código | 143 | 213 |
| Chamadas a `console.*`, incluindo tratamento de erros | 429 | 517 |
| Arquivos com import direto de SWR / TanStack Query | 75 / 1 | 97 / 1 |
| `tsc --noEmit` | Passou | Passou |
| ESLint em `src` | 146 erros e 346 avisos em 137 arquivos | 405 erros e 687 avisos em 241 arquivos |
| Erros que o ESLint marcou como corrigíveis automaticamente | 144 | 400 |
| Prettier com `--end-of-line auto` | 30 arquivos | 18 arquivos |
| `next build` sem configuração local | Falhou | Falhou |
| `next build` com endpoint e projeto fictícios | Passou com avisos | Passou com avisos |

Os números vêm da análise das árvores sintáticas de `src/**/*.ts` e `src/**/*.tsx` com TypeScript 5.7.2, do ESLint em JSON e dos comandos locais. A contagem exclui `_resources`, dependências e artefatos de build. As funções JavaScript e o manifesto `appwrite.json` foram analisados separadamente. Contagens de `any` e de logs servem para orientar a revisão, sem atribuir um defeito a cada ocorrência.

**Limites da verificação.** Os testes locais usaram Node 22.14.0, Yarn 1.22.22, os dois arquivos `yarn.lock` correspondentes e instalação com `--frozen-lockfile --ignore-scripts`. A revisão combinou varredura dos fontes, leitura dos fluxos e verificações isoladas com dados fictícios. Não houve acesso ao Appwrite implantado, às credenciais, ao envio de notificações ou a pagamentos reais. As permissões descritas são as do Git. O inventário do aplicativo e do antigo backend foi feito por leitura dos arquivos no GitHub. Os resultados de lint e build se referem apenas ao painel.

### Como reproduzir o diagnóstico do painel antigo

Usar a versão de Node de [.nvmrc](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/.nvmrc) e o Yarn de [package.json](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/package.json). Os comandos abaixo funcionam no PowerShell a partir da raiz. As duas variáveis de teste valem para o processo atual e servem apenas para compilar sem credenciais.

```powershell
yarn install --frozen-lockfile --ignore-scripts
yarn tsc --noEmit
yarn lint
yarn fm:check --end-of-line auto
$env:NEXT_PUBLIC_APPWRITE_ENDPOINT = 'http://127.0.0.1:1/v1'
$env:NEXT_PUBLIC_APPWRITE_PROJECT_ID = 'local-review'
yarn build
```

- **Ambiente.** Sem as variáveis, as duas versões falharam ao coletar os dados de `/_not-found`. O SDK chamou `setEndpoint` com valor indefinido. A [inicialização do provedor](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/context/jwt/auth-provider.tsx#L17) ocorre ao importar o módulo. Ao trocar a sessão, remover a inicialização e as variáveis do Appwrite. No painel novo, validar a URL da API e a configuração de identidade. A conexão com o PostgreSQL fica restrita ao backend.
- **Instalação.** O README original recomendava Node 20 e descrevia o servidor de demonstração. O [README atualizado](README.md) já aponta para Node 22, porta 8082 e ensaio de API com dados fictícios. Falta um `.env.example` sem valores sensíveis para os clientes integrados. Abrir exceção em [.gitignore](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/.gitignore) para esse exemplo. Escolher uma versão corrigida e suportada de Node para a nova base. Revisar scripts com `rm -rf` e `&` para Windows e CI.
- **Qualidade.** Na `main`, 135 dos 146 erros são de ordenação de imports. Os dois sem correção automática são retorno inconsistente em [avaliacao-form.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/avaliacao/sections/avaliacao-form.tsx#L285) e variável sombreada em [use-agenda.ts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/treinador/hooks/use-agenda.ts#L180). Tratar também os 10 avisos de dependências de hooks. Rodar as correções de estilo num PR isolado e revisar o diff.
- **Finais de linha.** O `fm:check` padrão marcou 944 arquivos no checkout Windows. Com `--end-of-line auto` sobraram 30. O [Prettier](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/prettier.config.mjs) exige LF e o Git local usa `core.autocrlf=true`. Definir LF em `.gitattributes` para os fontes, normalizar os arquivos de texto em mudança separada e manter a checagem normal na CI.

## Acesso e dados

Os itens P0 têm duas aplicações. Se o sistema antigo ainda estiver acessível, conter os riscos durante sua operação. Na base nova, reproduzir os testes de autorização e privacidade com usuários fictícios, sem transferir as permissões ou os dados históricos.

### P0.1 · Tornar a autorização explícita por academia

1. Em [appwrite.json](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/appwrite.json#L555), a coleção `Profiles` concede as quatro operações a `any` e desativa a segurança por documento. Outras coleções usam um ID de equipe fixo. Comparar o manifesto com o ambiente implantado antes de aplicar alterações. Em Appwrite, uma permissão concedida na coleção já pode dar acesso aos documentos. Ativar só a proteção por documento não revoga esse acesso. [Permissões de coleções e documentos](https://appwrite.io/docs/products/databases/legacy/permissions).
2. O [GET de alunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L98) aplica o filtro de academia quando recebido. O [POST de planos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/plans/route.ts#L138) usa a academia do corpo. O [controle de acesso das páginas](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/guard/role-based-guard.tsx) decide o que exibir. Criar uma função de servidor que valide sessão, vínculo ativo, papel e operação, confira a academia do registro e derive o contexto usado nas consultas. Implementar essa política na API comum para leituras, alterações, exclusões, arquivos e tarefas administrativas. [Autorização em Route Handlers](https://nextjs.org/docs/app/guides/authentication).
3. O [provedor](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/context/jwt/auth-provider.tsx#L83) assume `admin` se falta o papel. Há `STUDENT` na [página de conta](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/%28private%29/account/page.tsx#L16), `USER` no cadastro e `member` nas equipes. Definir um mapeamento único entre perfil, vínculo e permissões. Papel desconhecido deve bloquear a operação e permitir recuperar o vínculo. Tratar a troca de academia do suporte como ação explícita e auditável.
4. [Join Default Team](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/functions/Join%20Default%20Team/src/main.js#L17) e [Create Profile](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/functions/Create%20Profile/src/main.js#L17) recebem informações de usuário e papel do chamador. O [manifesto](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/appwrite.json#L42) permite execução por `any`. Enquanto o legado estiver ativo, restringir os executores. Na API nova, substituir essas funções por operações de cadastro e convite que obtenham a identidade do contexto autenticado e validem o papel de quem convida. [Execução de Functions](https://appwrite.io/docs/products/functions/execute).

**Critério de aceite.** Testar duas academias, um usuário em ambas com papéis distintos, outro com vínculo revogado e uma sessão expirada. Lista, detalhe, gravação e arquivo devem respeitar a academia ativa. A interface precisa mostrar a negativa corretamente. Testar no PostgreSQL se uma referência entre registros de academias diferentes é rejeitada e na API se o usuário sem vínculo recebe uma negativa, tanto pelo app quanto pelo painel.

### P0.2 · Unificar a identidade do painel e do aplicativo

| Caminho atual | Evidência | Correção |
| --- | --- | --- |
| Login real no navegador | [action.ts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/context/jwt/action.ts#L32) cria sessão e JWT. [utils.ts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/context/jwt/utils.ts#L102) mantém token, cabeçalho Axios e temporizador. | Centralizar a sessão. Hoje o token renovado no Axios pode divergir de `user.accessToken` usado em chamadas `fetch`. |
| Login por cookie | [auth/signin](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/auth/signin/route.ts#L14) grava `session.$id` e o [cliente SSR](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/lib/server/appwrite.ts#L15) passa o cookie a `setSession`. Agenda e pagamentos usam esse cliente em parte das operações. | O SDK antigo espera o segredo da sessão. Na reconstrução, eliminar esse cliente e usar o fluxo de sessão web descrito abaixo. [Guia de SSR do Appwrite](https://appwrite.io/docs/products/auth/server-side-rendering). |
| Login e cadastro de demonstração | [auth/sign-in](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/auth/sign-in/route.ts#L20) e [auth/sign-up](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/auth/sign-up/route.ts#L20) consultam uma lista em memória, usam o segredo de demonstração e devolvem o objeto com senha. | Retirar essas rotas do aplicativo publicado. Mover simulações para fixtures de teste e conferir consumidores antes de alterar URLs. |

**Direção recomendada.** O Next.js mantém a sessão web no servidor com cookie `HttpOnly`, `Secure` em HTTPS, `SameSite` apropriado e proteção contra requisições indevidas nas mutações. O Expo usa login pelo navegador do sistema com PKCE. Os dois clientes usam o mesmo provedor de identidade e a API Go aplica as mesmas regras de acesso. Ver [mapa de substituição](ARQUITETURA.md#mapa-de-substituição-do-appwrite) e [isolamento de código servidor no Next.js](https://nextjs.org/docs/app/guides/data-security).

O [cadastro](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/context/jwt/action.ts#L73) também cria ou altera perfil, associa equipe e captura falhas sem impedir a conclusão. Transformar isso em uma operação recuperável, com confirmação de vínculo antes de ativar perfis pré-cadastrados. Em [guest-guard.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/guard/guest-guard.tsx#L23), restringir `returnTo` a destinos internos permitidos. Ao sair ou trocar de academia, limpar cache, seleção e dados da sessão anterior.

**Critério de aceite.** Entrar, recarregar a página, criar e editar um compromisso, listar pagamentos, expirar a sessão e sair. Todos os caminhos devem reconhecer a mesma identidade. Uma falha ao criar perfil precisa deixar o cadastro pendente e permitir repetição sem duplicar o usuário.

### P0.3 · Reduzir dados expostos e registrados

- A [agenda](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/treinadores/%5Bid%5D/agenda/route.ts#L22) imprime cabeçalhos e corpo em `PUT` e `DELETE`. A [lista de alunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L145) registra documentos inteiros. O [schema](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/schemas/aluno-schema.ts#L130) registra CPF, endereço e foto durante a validação. Remover esses registros e manter apenas nome da operação, identificador de correlação, tempo e código de resultado. Revisar acesso e retenção dos logs já produzidos. [Guia de logs da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).
- As respostas de [academias](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/academias/route.ts#L28), [detalhe](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/academias/%5Bid%5D/route.ts#L21) e [minhas academias](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/academias/me/route.ts#L27) incluem `GatewayKey`. Retirar o campo de leitura e manter credenciais do provedor no servidor. Se houver chave real exposta, rotacioná-la. A [consulta de e-mail](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/treinadores/check-email/route.ts#L44) usa cliente privilegiado e devolve o perfil. Restringir a operação e retornar apenas o resultado necessário ao cadastro.
- A listagem de alunos não precisa transportar todo o endereço, CPF e dados de pagamento. Separar os formatos de lista, detalhe, edição e exportação. Limitar também histórico médico e PDFs a quem tem permissão específica. Verificar as respostas e os logs com dados sintéticos identificáveis.

## Falhas funcionais

### Quatro casos reproduzidos localmente

As verificações executaram o código TypeScript das duas revisões em isolamento, com um substituto do SDK que devolve dados controlados. São candidatos a testes de regressão. Não dependem do banco real.

| Caso | Resultado observado | Resultado que o teste deve exigir |
| --- | --- | --- |
| `GET /api/alunos` com 23 perfis, sem filtro, páginas 0, 1 e 2 de tamanho 10 | A `main` informa totais **10, 10, 3**. A `staging` informa **23, 23, 23** com a mesma simulação. | Entregar 10, 10 e 3 linhas, com `total = 23` nas três páginas. Repetir com filtro aplicado antes de contar. |
| [AlunoSchema](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/schemas/aluno-schema.ts#L87) com objeto vazio | `safeParse({})` retorna sucesso em ambas. O [POST](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L251) exige nome, e-mail, telefone e nascimento. | O schema de criação deve rejeitar os quatro campos ausentes. Uma edição parcial pode omitir os campos que não mudaram. |
| [revalidateEndpoint](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/utils/revalidate-endpoint.ts#L1) para a mesma URL de mensalidades | A chave em texto retorna `false`. A chave em array retorna `true`. O [hook](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/hooks/use-mensalidades.ts#L11) lê por texto e invalida com esse predicado. | A mutação deve atualizar o cache consultado. A tela não deve precisar de chamadas manuais extras para compensar. |
| [response](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/utils/response.ts#L12) com uma mensagem de erro em texto e status 400 | Anuncia `application/json`, mas `Response.json()` falha nas duas branches. | Responder sempre com um objeto JSON válido. O cliente precisa preservar mensagem, código e status. |

### P1.1 · Academias, alunos e planos

- **Seleção de academia.** O [seletor](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/academias/academia/sections/academia-select.tsx#L32) procura `$id` e `name` com `any`. O [hook](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/academias/academia/hooks/use-list-academia.ts#L18) recebe da [API](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/academias/route.ts#L10) os campos `Id` e `Name`. A [página de alunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/%28private%29/aluno/list/page.tsx#L44) ainda converte a seleção para `any`. Usar um tipo único e testar seleção, recarga e troca de academia com usuário de suporte. Substituir a busca fixa das 100 primeiras academias por busca paginada quando necessário.
- **Cadastro de academia.** O [formulário](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/academias/academia/sections/academia-form.tsx#L22) usa `Nome` e `Logradouro`. O [POST](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/academias/route.ts#L154) espalha os dados recebidos no documento, mas o manifesto declara `name` e `addressStreet`. Mapear explicitamente os campos aceitos tanto na criação quanto na edição. Fazer o teste de ida e volta, incluindo os opcionais.
- **Lista de alunos.** A [rota](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L132) pagina antes de filtrar por plano e usa o tamanho da página como total. O [DataGrid](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/components/data-grid/data-grid.tsx#L36) delega paginação, filtro e ordenação ao servidor, mas [useListAlunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/hooks/use-list-alunos.ts#L10) não envia a ordenação. A [tela](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/view/aluno-list-view.tsx#L66) calcula os indicadores só da página atual. Aplicar todos os filtros antes da paginação, ordenar por campo permitido com desempate por ID e voltar à página zero quando a busca mudar. Contabilizar os indicadores no conjunto filtrado ou identificá-los como dados da página.
- **Consulta dos planos.** [Linhas 148–183 da rota de alunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L148) montam um `Query.equal` separado por ID. O Appwrite combina filtros com `AND`. No PostgreSQL, consultar alunos com a assinatura ativa e o plano em uma operação que preserve o aluno sem plano. Filtrar antes de paginar e conferir se cada aluno aparece uma vez. Planejar os índices de busca para [planos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/plans/route.ts#L61), [aulas](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/aulas/route.ts#L121), [academias](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/academias/route.ts#L68) e [notificações](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/notificacoes/route.ts#L84). O manifesto da `main` não declara os índices de texto desses campos. [Consultas do Appwrite](https://appwrite.io/docs/products/databases/legacy/queries).
- **Edição parcial.** O [formulário de aluno](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/aluno-form.tsx#L105) remove `null` e texto vazio antes de salvar. A [rota de edição](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/%5Bid%5D/route.ts#L151) depende deles para apagar foto, CPF ou complemento. Gerar a alteração com os campos modificados do React Hook Form. Distinguir omissão, remoção explícita e valor zero. Testar alteração de plano, de treinador e remoção de foto. Conferir também `trainerId`, que é filtrado na API e não aparece nos atributos de `Profiles` da `main`.
- **Gravação em etapas.** O [hook de criação](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/hooks/use-create-aluno.ts#L20) envia a foto com usuário temporário e o [servidor](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L271) grava perfil e assinatura separadamente. Se o segundo passo falhar, a repetição pode criar dados duplicados ou deixar arquivos órfãos. Gravar perfil e assinatura na mesma transação, atribuir um ID estável à operação e prever compensação para arquivos externos. Definir também o destino de assinaturas, cobranças e arquivos ao excluir um perfil.

### P1.2 · Pagamentos e mensalidades

| Problema no código | Correção e teste de aceite |
| --- | --- |
| [payments/route.ts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/%5Bid%5D/payments/route.ts#L70) espera `paymentId` em uma URL sem esse segmento. Na [rota individual do pagamento](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/%5Bid%5D/payments/%5BpaymentIdParam%5D/route.ts#L8), o PUT usa o ID do pagamento como ID do aluno e depois lê um parâmetro inexistente. O DELETE também espera `paymentId`. | Separar coleção e detalhe em `/v1/academias/{id}/alunos/{alunoId}/pagamentos/{pagamentoId}`. Para uma baixa confirmada, registrar estorno com histórico em vez de apagar o lançamento. Conferir a associação entre academia, aluno e pagamento. Testar com três IDs distintos e validar que o registro correto foi alterado. |
| [useListPayments](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/hooks/use-list-payments.ts#L13) envia página e limite e lê `total`. O [GET](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/%5Bid%5D/payments/route.ts#L141) não usa a paginação nem devolve esse total. | Responder com os mesmos campos das outras listas, ordem determinística e datas ISO. Testar um histórico com mais de 25 pagamentos. |
| A [geração em lote](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/mensalidades/generate/route.ts#L123) lê uma página de mensalidades, verifica existência em memória e grava com `ID.unique()`. O [cadastro manual](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/%5Bid%5D/mensalidades/route.ts#L155) também separa verificação e criação. | Usar uma cobrança por assinatura e competência. Garantir unicidade no PostgreSQL e tratar repetição como operação já concluída. Testar duas requisições simultâneas, histórico extenso e falha no meio do lote. |
| O [controle de mensalidades](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/mensalidade-control.tsx#L107) anuncia a quantidade solicitada, mesmo que algumas já existam. A regra de atraso exclui apenas as pagas e pode contar canceladas ou pendentes em dois grupos. | Mostrar a quantidade criada que veio da API. Centralizar transições de estado e a regra de vencimento. Definir como representar dinheiro e datas civis, validar `meses` como inteiro de 1 a 12 e respeitar o início e o fim da assinatura. Testar dia 31, fevereiro, virada do mês, cancelamento e estorno. |

### P1.3 · Agenda, aulas e avaliações

- A [agenda](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/treinadores/%5Bid%5D/agenda/route.ts#L190) pagina aulas, busca horários à parte, depois consulta reservas por horário e um perfil por reserva. Por fim retorna `events.length`. Buscar por intervalo visível e academia, juntar IDs para consultas em lote e aplicar uma única regra de ordenação e paginação ao calendário. Medir a quantidade de chamadas com 1, 25 e 100 horários.
- A [verificação de conflitos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/treinadores/%5Bid%5D/validar-horario/route.ts#L51) filtra horários em memória e consulta reservas em um laço. A [criação](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/treinadores/%5Bid%5D/avaliacoes/route.ts#L329) pode abrir novo horário antes de gravar a avaliação. Revalidar o intervalo e a capacidade na gravação, cobrir concorrência e desfazer horários órfãos. Duas reservas simultâneas para a última vaga devem produzir uma confirmação e um conflito.
- A [rota de agenda](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/treinadores/%5Bid%5D/agenda/route.ts#L84) acrescenta UTC ao horário recebido e usa hora local na leitura. Os [utilitários](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/treinador/utils/index.ts#L155) extraem hora de `toISOString()`. Definir o fuso da academia, converter uma vez ao salvar e exibir no fuso escolhido. Testar um evento próximo da meia-noite com navegador e servidor em fusos diferentes.
- O [formulário de avaliação](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/avaliacao/sections/avaliacao-form.tsx#L230) usa `fetch` com token do contexto, temporizador e estados de validação. Limpar o temporizador não cancela uma requisição já iniciada. Cancelar chamadas obsoletas ou descartar respostas antigas. Separar indisponibilidade da API de horário livre e centralizar a busca de horários disponíveis.

### P1.4 · Conta, notificações e arquivos

- [Recuperar senha](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/view/jwt/jwt-reset-password-view.tsx#L55) espera um segundo e redireciona. [Atualizar senha](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/view/jwt/jwt-update-password-view.tsx#L84) encaminha para o caminho do Amplify. [Preferências de notificação](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/account/sections/view/account-notifications.tsx#L57) simula sucesso. Implementar recuperação e confirmação no provedor de identidade e gravar as preferências pela API. Ocultar ações incompletas até sua implementação. Confirmar a alteração depois de recarregar a página.
- Em [users/push-token](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/users/push-token/route.ts#L40), POST, DELETE e GET comparam `userId` ao próprio token. Usar o ID da conta autenticada, como em [auth/me](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/auth/me/route.ts#L30). Os campos `pushToken` e `lastPushTokenUpdate` não constam em `Profiles` nos dois manifestos. Unificar os dois clientes em um cadastro de dispositivos associado à conta, com registro, atualização e revogação. Testar cadastro, troca de conta, revogação e consentimento.
- [Check Payment Status](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/functions/Check%20Payment%20Status/src/main.js#L187) não está declarado nos manifestos. Lê até 1.000 cobranças, envia em sequência e não chama o verificador de recibos. Reescrever o envio como tarefa do serviço novo, paginar, deduplicar por cobrança, data e tipo de aviso e processar os recibos. Separar “aceito para envio” de “entregue”.
- O [upload de avatar](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/upload/avatar/route.ts#L63) usa MIME declarado, permite leitura pública e aceita até 5.242.880 bytes, enquanto o [bucket](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/appwrite.json#L1874) declara 5.000.000. Verificar conteúdo, titular e limite comum. Em [accounts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/accounts/%5Bid%5D/route.ts#L128), `getFileView` do SDK Node 17 devolve uma promessa de bytes, usada ali como URL e descartada pela verificação de tipo. Substituir o fluxo por armazenamento privado, guardar o identificador do arquivo e obter autorização de leitura de curta duração na API. [Boas práticas de upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

## Arquitetura proposta

**Separar a experiência de uso das regras do produto.** O painel conserva `src/features` e as URLs de navegação. O app substitui o acesso direto ao Appwrite por um cliente HTTP. Na [proposta de arquitetura](ARQUITETURA.md), o Go concentra autorização, consultas e gravações. Uma mudança na regra de reserva precisa valer para os dois clientes desde a primeira entrega.

### Estrutura sugerida para a API e o painel

```text
API Go em backend/
  cmd/api/                           processo HTTP
  cmd/worker/                        tarefas agendadas e avisos
  internal/acesso/                   identidade e vínculos por academia
  internal/alunos/                   cadastro, convites e consultas
  internal/agenda/                   aulas, reservas e presença
  internal/financeiro/               planos, cobranças e pagamentos
  db/migrations/                     esquema PostgreSQL versionado
  api/openapi.yaml                   contrato compartilhado

Painel Next.js
src/
  app/
    (private)/aluno/list/page.tsx     composição da página e acesso inicial
    api/                              sessão web e adaptação de chamadas ao Go
  features/
    alunos/
      forms/                         valores e validação do formulário
      mappers/                       conversão entre contrato e modelo da tela
      client/
        alunos-api.ts                chamadas tipadas
        alunos-keys.ts               cache e invalidação
        use-list-alunos.ts           integração com SWR
      components/                    formulário, filtros e tabela
      views/aluno-list-view.tsx      composição da tela e seus diálogos
  lib/api/                           tipos gerados do contrato da API
  lib/server/                        sessão web e configurações privadas
  lib/http/                          transporte e formato de erro
  components/                        elementos visuais compartilhados
  theme/                             tokens, variantes e configuração do MUI

App Expo
  src/services/                      consumo da API, tipos gerados e cache
  src/context/                       sessão e academia ativa
```

| Regra de dependência | Como aplicar no TreinOPP |
| --- | --- |
| O servidor controla o acesso. | O Next.js gerencia a sessão web. A API verifica a identidade, a operação e o acesso ao recurso. O aplicativo passa pelas mesmas verificações. A representação de um botão no React serve apenas à navegação. |
| O contrato separa modelo de tela e armazenamento. | Gerar tipos para os clientes a partir do OpenAPI. Usar Zod nas fronteiras de entrada da interface e validar novamente na API. Adaptar `Id/Nome` onde a tela ainda precisar desse formato. Um `File` pertence ao formulário. Uma referência persistida pertence ao perfil. |
| Módulos expõem operações pequenas. | [aula-form](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/aulas/sections/aula-form.tsx#L3) depende do tipo interno de treinador e [agenda-form](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/treinador/sections/agenda-form.tsx#L27) importa `TipoAula` de aulas. Expor contratos estáveis e um seletor compartilhado quando necessário. Evitar importar stores e telas internas de outros módulos. |
| Cada estado tem um dono. | Filtros navegáveis, ordenação e página podem ficar na URL. SWR guarda dados remotos. React Hook Form controla o rascunho. Diálogo e ID em edição podem ser locais. Reservar Zustand para estado compartilhado, como a academia ativa. Ao trocar o contexto, encerrar edições anteriores e descartar seleções antigas. |

### O que mudar nos contratos e nos hooks

1. **Tipos e validação.** [tsconfig.json](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/tsconfig.json) já usa `strict`, mas [UserType](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/types.ts#L1) é `Record<string, any>` e a [configuração de lint](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/eslint.config.mjs) desativa `no-explicit-any` e `react/jsx-key`. Começar por sessão, perfis, pagamentos e relacionamentos. Receber dados externos como `unknown`, aplicar `safeParse` e usar schemas separados de criação e de edição. Nenhuma das 45 rotas da `main` importa Zod diretamente. No serviço Go, validar os tipos e invariantes do contrato independentemente da tela. Cobrir as operações com testes de integração.
2. **Formatos de resposta.** O [hook de aluno](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/hooks/use-create-aluno.ts#L37) declara `axios.post<IAluno>`, mas a [rota](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/api/alunos/route.ts#L342) devolve `{ message, aluno }`. O [interceptor](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/lib/axios.ts#L11) descarta o status e entrega objetos ou textos diferentes. Tipar as respostas efetivas, escolher uma convenção de erros com código, mensagem e campos inválidos e preservar o status HTTP. Diferenciar lista vazia, falha de permissão, falha de rede e dados em atualização.
3. **Cache.** Manter SWR como padrão inicial. O único import de `@tanstack/react-query` está no [QueryProvider](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/providers/query-provider.tsx#L9). Remover o provedor, devtools e dependências se o inventário final confirmar a ausência de consumidores. Unificar [use-list-plans de alunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/hooks/use-list-plans.ts) com [use-list-plans de planos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/gym-plans/hooks/use-list-plans.ts). Consolidar [axios.ts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/lib/axios.ts) e [axios/endpoints.ts](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/lib/axios/endpoints.ts). Não misturar callbacks que retornam dados e notificações visuais disparadas pelo transporte.
4. **Chaves previsíveis.** Padronizar as tuplas de cache e o fetcher na mesma mudança. A chave deve incluir o contexto que muda a resposta, sem conter credenciais. Ao editar um aluno, revalidar o detalhe e as páginas da academia correspondente. Ao alterar uma mensalidade, revalidar o histórico e o resumo financeiro. Testar troca de academia e novo login na mesma aba. [Revalidação por filtro no SWR](https://swr.vercel.app/docs/mutation).

Exemplo de contrato para o novo módulo, a ser usado junto com um fetcher que interprete essas chaves.

```ts
type FiltrosAlunos = {
  pagina: number
  limite: number
  busca: string
  planoId?: string
  ordem: 'nome' | 'cadastro'
}

export const alunosKeys = {
  lista: (academiaId: string, filtros: FiltrosAlunos) =>
    ['alunos', academiaId, 'lista', filtros] as const,
  detalhe: (academiaId: string, alunoId: string) =>
    ['alunos', academiaId, 'detalhe', alunoId] as const,
  mensalidades: (academiaId: string, alunoId: string) =>
    ['alunos', academiaId, 'mensalidades', alunoId] as const,
}
```

### Componentes que vale dividir primeiro

| Arquivo na `main` | Linhas | Extração sugerida |
| --- | ---: | --- |
| [avaliacao-form.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/avaliacao/sections/avaliacao-form.tsx) | 887 | Separar schema, conversão de valores, busca de horários e seções de identificação, agendamento e dados clínicos. Compartilhar regras com [avaliacao-new-edit-form](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/avaliacao/sections/avaliacao-new-edit-form.tsx). |
| [mensalidade-control.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/mensalidade-control.tsx) | 723 | Extrair cálculo de situação e totalizadores para funções testáveis. Separar tabela, edição, geração em lote e confirmação de exclusão. Substituir combinações de booleanos por uma ação ativa com o ID correspondente. |
| [disponibilidade-form.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/treinador/sections/disponibilidade-form.tsx) e [agenda-form.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/treinador/sections/agenda-form.tsx) | 552 e 540 | Centralizar calendário, fuso, recorrência e validação de intervalos. Manter os componentes responsáveis pelos campos e pelo retorno ao usuário. |
| [aluno-form.tsx](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/aluno-form.tsx) | 493 | Extrair conversão de dados e seções de cadastro, endereço, foto e plano. Inicializar valores de modo estável e redefinir o formulário ao trocar de registro sem apagar edições em andamento. |

A medida de sucesso é conseguir testar a regra sem montar um componente MUI. Extrair componentes comuns após comparar dois fluxos reais. Um único formulário genérico para todos os cadastros tenderia a acumular exceções.

## React e MUI

### Sequência de atualização

As versões instaladas vêm do `yarn.lock`. Os destinos são linhas de atualização verificadas nos guias oficiais e no registro npm em 22/12/2026. Selecionar as versões de correção compatíveis ao abrir cada PR e registrar o novo lockfile.

| Pacote | Base atual | Caminho recomendado |
| --- | --- | --- |
| Next.js | 14.2.22 | O [quadro de suporte](https://nextjs.org/support-policy) coloca a linha 14 fora de suporte. Migrar pelo [guia da 15](https://nextjs.org/docs/app/guides/upgrading/version-15) até a [16](https://nextjs.org/docs/app/guides/upgrading/version-16). Validar o build e os contratos em cada passagem. |
| React e React DOM | 18.3.1 | Migrar juntos para 19 com os respectivos tipos e a etapa compatível do Next. `react-joyride@2.9.3` declara suporte até React 18. Verificar uso de [walktour](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/components/walktour/walktour.tsx#L12) e remover ou atualizar antes. [Migração do React](https://react.dev/blog/2024/04/25/react-19-upgrade-guide). |
| Material UI, integração Next e Lab | 6.3.0, 6.4.3 e 6.0.0-beta.21 | Atualizar primeiro dentro da linha 6. Depois seguir [6 → 7](https://mui.com/material-ui/migration/upgrade-to-v7/) e [7 → 9](https://mui.com/material-ui/migration/upgrade-to-v9/). Conferir Emotion, `@mui/system` e o adaptador do App Router em cada combinação. |
| MUI X | Data Grid e Date Pickers 7.29.4, Tree View 7.29.1 | Com Material compatível, migrar X de 7 para 8 e depois para 9. A linha X 9 consultada aceita Material 7.3+ da série 7 ou 9. Verificar se Tree View ainda é necessário, pois a referência direta identificada é a [extensão de tema](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/theme/extend-theme-types.d.ts#L2). |
| Appwrite Web e Node | 17.0.0 na `main` e 16.0.0 na `staging` | Retirar os dois SDKs e as respectivas variáveis de cada aplicação ao substituir o último uso. Identidade, dados, arquivos, tarefas e notificações estão no [plano de substituição](ARQUITETURA.md#mapa-de-substituição-do-appwrite). |
| Formulários e ferramentas | React Hook Form 7.54.2, resolvers 3.9.1, Zod 3.24.1, TypeScript 5.7.2, ESLint 9.17.0 | Atualizar por grupos compatíveis. Testar as transformações de entrada e saída antes de adotar Zod 4. Manter lint, tipos e formatação como comandos independentes. Revisar alertas de dependências diretas e transitivas em cada PR. |

### Pontos que exigem intervenção manual

- **Next e App Router.** Tornar assíncronos `cookies()` em [settings/server](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/components/settings/server.ts#L12), no cliente de sessão e no login. Adaptar `params` e `searchParams` nas páginas e rotas dinâmicas. Definir explicitamente o cache das respostas autenticadas. Conferir a regra SVG do [Webpack](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/next.config.mjs#L24) antes de trocar para Turbopack. O `--webpack` da linha 16 permite manter o empacotador durante a transição. O modo opcional de exportação estática do template conflita com rotas autenticadas e cookies.
- **Fronteira de execução.** Das 45 rotas, 30 declaram Edge e 21 dessas importam `node-appwrite`. Oito rotas misturam os SDKs web e Node. Retirar a dependência dos dois SDKs e deixar no Next.js apenas a integração web necessária com o backend. Os builds emitiram avisos de imports de React no caminho `_mock/_auth → _mock/index → _calendar → theme → MUI/Emotion`. Isolar fixtures de dados da camada visual e eliminar reexportações que levem código de UI a rotas de API.
- **Grid e botões.** O [formulário de academia](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/academias/academia/sections/academia-form.tsx#L121) usa `Grid item xs md` e o [de aluno](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/aluno-form.tsx#L177) usa `Grid2 size`. Migrar o primeiro modelo para `size` e aplicar a mudança de nome no Material 7. Trocar `LoadingButton` do Lab por `Button loading` a partir de 6.4. Verificar imports diretos e nomeados. [Grid](https://mui.com/material-ui/migration/upgrade-to-grid-v2/) e [LoadingButton](https://mui.com/material-ui/migration/upgrade-to-v6/).
- **Tema e formulários.** Preservar `src/theme` e seus componentes. Revisar `InputProps`, `inputProps` e `PaperProps` por componente ao migrar para `slotProps`. Conferir o [provedor do App Router](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/layout.tsx#L6), hoje em `v14-appRouter`, junto da atualização do Next. Comparar tema claro e escuro, SSR, foco, contraste e responsividade. [APIs descontinuadas](https://mui.com/material-ui/migration/migrating-from-deprecated-apis/) e [integração Next](https://mui.com/material-ui/integrations/nextjs/).
- **Data Grid.** [use-table](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/hooks/use-table.tsx#L35) inicializa a seleção como array. No X 8 ela passa a usar `type` e um conjunto de IDs. Atualizar o wrapper e as operações de seleção e revisar as [barras de ferramentas](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/aluno-toolbar.tsx#L79). Testar seleção em páginas diferentes, filtros, ordenação e exportação. [X 7 → 8](https://mui.com/x/migration/migration-data-grid-v7/) e [X 8 → 9](https://mui.com/x/migration/migration-data-grid-v8/).
- **Datas e idioma.** [RHFDatePicker](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/components/hook-form/rhf-date-picker.tsx#L20) usa `DatePickerProps<Dayjs>` e converte valores para UTC. Revisar genéricos, campos, leitura pelo teclado e datas sem horário. Carregar `pt-br` diretamente no [LocalizationProvider](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/locales/localization-provider.tsx) e garantir `lang="pt-BR"` no [layout dinâmico](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/layout.tsx#L47). [Pickers 7 → 8](https://mui.com/x/migration/migration-pickers-v7/) e [8 → 9](https://mui.com/x/migration/migration-pickers-v8/).

### Desempenho e experiência de uso

O relatório `First Load JS` do Next mostrou os valores abaixo. São estimativas do JavaScript inicial do build de produção com configuração fictícia. A latência da rede, os dados reais e o tempo de interação ainda precisam ser medidos no navegador.

| Rota | `main` | `staging` | Primeira investigação |
| --- | ---: | ---: | --- |
| `/auth/jwt/sign-in` | 673 kB | 673 kB | Medir o custo dos provedores globais e das [reexportações de autenticação](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/auth/view/jwt/index.ts). Manter as páginas públicas independentes do painel quando possível. |
| `/aluno/list` | 852 kB | 847 kB | Adiar a carga dos formulários, do controle de mensalidades e de diálogos fechados. |
| `/treinador/list` | 955 kB | 960 kB | Conferir o que a listagem importa de agenda, disponibilidade e avaliações. |
| `/treinador/[id]/avaliacoes` | 1,30 MB | 1,31 MB | Investigar a inclusão de `@react-pdf/renderer` e dos formulários de edição. [A tela de edição importa PDF diretamente](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/treinadores/avaliacao/sections/view/avaliacao-edit-view.tsx#L10). Carregar o gerador ao solicitar o documento. |

Medir a composição dos pacotes antes e depois com o mesmo empacotador. Manter componentes estáticos no servidor e limitar `'use client'` às partes interativas. Conferir o custo dos estilos de mapa, gráfico, galeria e fontes em [global.css](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/global.css). Avaliar [carregamento sob demanda](https://nextjs.org/docs/app/guides/lazy-loading) nos pontos comprovadamente pesados. A lista de treinos da `main` exibe apenas texto, portanto seu peso não serve como referência para a funcionalidade completa.

Separar carregamento, vazio, erro com nova tentativa e permissão insuficiente nas listas. Os hooks expõem `error`, mas telas como [aluno-list-view](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/alunos/sections/view/aluno-list-view.tsx#L66) o ignoram. Verificar nomes acessíveis nos botões de ícone, foco ao abrir e fechar os diálogos, formulários apenas com teclado, mensagens de erro ligadas aos campos e largura de celular. Nos 75 usos diretos de `IconButton` da `main`, 70 não têm `aria-label` ou `aria-labelledby` explícitos. Usar essa contagem para triagem, pois conteúdo, propriedades repassadas e Tooltips podem fornecer nome acessível.

## Integração da staging

A `staging` já contém trabalho que vale preservar. A [lista de treinos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/%28private%29/treino/list/page.tsx) substitui o [placeholder da main](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/app/%28private%29/treino/list/page.tsx), há APIs para exercícios e equipamentos e existe uma política de equipes em [TEAM_PERMISSIONS.md](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/docs/TEAM_PERMISSIONS.md) e [MEMBER_ACCESS_RESTRICTION.md](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/docs/MEMBER_ACCESS_RESTRICTION.md). Usar esses arquivos como referência de produto. Implementar os fluxos mantidos no serviço novo, sem importar as coleções, credenciais ou permissões anteriores.

| Prioridade | Diferença encontrada | Antes de integrar |
| --- | --- | --- |
| P0 | Os POSTs de [alunos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/alunos/route.ts#L164) e [treinadores](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/treinadores/route.ts#L177) extraem o Bearer, mas criam o cliente privilegiado com `NEXT_PUBLIC_APPWRITE_API_KEY`. Esses POSTs não usam o token extraído para autenticar o autor dessas gravações. | Na nova API, resolver a identidade e autorizar a ação na academia antes de criar o vínculo. Manter credenciais de serviço exclusivamente no servidor. O prefixo público é inadequado para uma chave, mas, isoladamente, não comprova exposição de um valor. Revisar os artefatos publicados e rotacionar caso necessário. [Variáveis no Next.js](https://nextjs.org/docs/app/guides/environment-variables). |
| P0 | O [manifesto](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/appwrite.json#L1196) muda `Profiles.tenantId` de texto obrigatório para array opcional. Ativa segurança por documento em perfis e planos, enquanto `Payments` e `Subscriptions` mantêm permissões de equipe fixa. O [guard](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/auth/guard/team-based-guard.tsx#L59) tem caminhos para a equipe selecionada e para qualquer equipe. | Criar vínculos e papéis por academia em tabelas próprias. Exigir um contexto de academia nas operações restritas e testar com dados fictícios. |
| P1 | [Create Profile](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/functions/Create%20Profile/src/main.js#L93) devolve `profileId` como texto. A [rota](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/alunos/route.ts#L335) faz `newAluno = createProfileResult.profileId` e depois usa `newAluno.profileId`. A associação à equipe pode ocorrer antes da verificação de perfil duplicado. | Criar perfil, vínculo e assinatura em uma transação no PostgreSQL. Tipar e validar a resposta da API. Separar o envio do convite, permitindo sua repetição segura. Testar usuário novo, já cadastrado, com plano e sem plano, inclusive com falha na assinatura. |
| P1 | A [listagem](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/alunos/route.ts#L91) usa uma página de membros, exclui `owner` e filtra por plano após a paginação. [Treinos](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/treinos/route.ts#L286) faz várias consultas de diagnóstico quando não encontra instâncias. | Paginar vínculos, selecionar os papéis que representam alunos, corrigir a consulta completa e remover leituras de diagnóstico. Testar lista vazia e equipe com mais de 25 membros. |
| P1 | Foram adicionadas coleções para modelos e instâncias de treino. O manifesto contém duas coleções chamadas [Exercises](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/appwrite.json#L620) com [IDs diferentes](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/appwrite.json#L2805). A [criação de treino](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/treinos/route.ts#L436) grava modelo, instância e exercícios em sequência. | Criar um único catálogo de exercícios na base nova e usar transação para salvar modelo, treino do aluno e séries. Garantir retomada sem duplicação após falha intermediária. Decidir quem pode criar, alterar e aplicar um treino. |
| P1 | Existem duas famílias de telas de avaliação. O [POST geral](https://github.com/Joao-AugustoPF/treinopp-platform/blob/c26dc48f415e28f31507ebc5e9a15ba0cb4999b8/src/app/api/avaliacoes/route.ts#L280) lê `params.treinadorId` para criar um horário, mas `/api/avaliacoes` não possui esse segmento. | Usar uma operação comum para avaliações gerais e por treinador. Obter o treinador de um campo validado ou de uma rota dinâmica. Compartilhar as regras de horários, cancelamento e vínculo. |

**Estratégia de integração.** Preservar os dois commits de referência. Incorporar somente os fluxos e componentes úteis da `staging`, um módulo por vez. Usar um banco PostgreSQL novo, dados fictícios e um contrato comum ao painel e ao app. Validar as telas com a API nova. Manter as rotinas antigas fora do novo deploy, sem executar importações ou excluir recursos do ambiente anterior.

## Plano de execução

### Sequência sugerida de PRs

| PR | Entrega | Critério para concluir |
| --- | --- | --- |
| 1 | Registrar a linha de base do painel, corrigir exposições do legado ainda ativo e separar rotas de demonstração. | Os dados privados ficam fora dos logs e das respostas desnecessárias. Os quatro casos reproduzidos têm testes de regressão. |
| 2 | Preparar serviço Go, banco vazio, migrações SQL, OpenAPI e ambiente de teste. | A CI cria o banco do zero. O contrato gera tipos que o painel e o app conseguem usar. |
| 3 | Substituir o login e as equipes por identidade comum, convites e autorização por academia. | Login, recuperação, troca de academia, revogação e logout passam nos dois clientes. |
| 4 | Integrar alunos, aulas, reservas e presença nos dois clientes. | A listagem tem totais corretos. Duas pessoas disputando a última vaga geram uma confirmação e um conflito. |
| 5 | Atualizar Next e React, automatizar lint e corrigir os avisos de imports em mudanças isoladas. | Sessão, rotas dinâmicas, SVG, SSR e navegação passam. Lint e build são verificados separadamente. |
| 6 | Implementar planos, cobranças, pagamentos, cadastro de dispositivos e tarefas de aviso. | A repetição de comandos não duplica mensalidades. O aviso respeita as preferências e o estado atualizado da cobrança. |
| 7 | Migrar Material e MUI X em mudanças separadas. | Comparações visuais de tabela, diálogo, datas, tema e celular aprovadas. Seleção e teclado continuam funcionando. |
| 8 | Integrar arquivos, avaliações, equipamentos, treinos, progresso e funções sociais mantidas. | Convites, arquivos, históricos e agenda respeitam a academia ativa. Treinos e reservas aparecem nos dois clientes. |
| 9 | Retirar SDKs, rotas e variáveis antigas. Validar a distribuição do painel e do app e medir o carregamento. | Ambos funcionam sem Appwrite. Banco novo com restauração testada e clientes compatíveis com o contrato publicado. |

Esses PRs representam frentes de trabalho. Podem ser divididos em mudanças menores. Se o ambiente antigo continuar exposto a usuários reais, antecipar a contenção dos riscos P0 e a atualização do Next. A nova versão do app deve estar disponível antes de planejar a retirada do serviço anterior.

### Limpeza e manutenção contínua

- **Código de demonstração.** `_resources` contém 746 arquivos fora da compilação TypeScript. Há referências diretas a `src/_mock` em 12 rotas, inclusive imports que podem estar ociosos. Revisar [dashboard](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/sections/overview/app/view/overview-app-view.tsx#L10), papéis, políticas, detentos e unidades com o responsável pelo produto. [Gestão de usuários](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/features/management/users/hooks/use-list-users.ts#L17) pede `/api/users`, mas os handlers locais de coleção e detalhe estão em `route.txt`. Confirmar se há API externa. Remover do painel publicado o que for apenas exemplo, preservando fixtures dos testes.
- **Dependências.** Há 96 dependências diretas de execução. [knip.json](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/knip.json) existe, mas o analisador não está declarado no manifesto. Fixar a ferramenta na CI e validar candidatos como `aws-amplify`, `firebase`, `@supabase/supabase-js` e `fs`. Conferir importações dinâmicas, CSS, pacotes de tema e dependências exigidas por outros pacotes. O [botão de saída](https://github.com/Joao-AugustoPF/treinopp-platform/blob/e8a66f343409af6736b891a2f5d850cb0d4c72e0/src/layouts/components/sign-out-button.tsx#L4) ainda importa Auth0. Resolver avisos de `@mui/system` e `highlight.js` conforme as bibliotecas que ficarem.
- **Functions antigas.** O manifesto declara Node 16, [fora de manutenção](https://nodejs.org/en/about/eol). Recriar operações de usuário e equipe na API, agendar os avisos pelo worker e deixar `functions/test` fora da reconstrução. A pasta contém uma função de demonstração. Não foi encontrada suíte automatizada de aplicação nem workflow versionado em `.github/workflows` nas revisões do painel.
- **Testes.** Usar testes unitários para validação, conversões, datas e cobranças. Testar os handlers da API contra PostgreSQL isolado para verificar autorização, integridade e concorrência. Cobrir os fluxos centrais no navegador e no app Expo. Adicionar comparações visuais antes da migração do MUI. Usar simuladores para pagamentos e notificações.
- **CI e revisão.** Executar instalação determinística, tipos, ESLint, Prettier, testes e build em cada PR. Incluir testes Go, validação de migrações SQL, contratos dos clientes e revisão de dependências. Enquanto houver avisos antigos, acompanhar a contagem e impedir regressões. Após a limpeza, exigir zero avisos e manter atualizações pequenas e regulares.

**Primeira entrega de produto sugerida.** A recepção localiza o 23º aluno, cria uma aula com uma vaga e acompanha a reserva feita pelo celular. Ao recarregar o painel, a vaga continua ocupada e a recepção consegue confirmar a presença. Ao trocar de academia, nenhuma dessas informações reaparece. O [roteiro da API](ARQUITETURA.md#primeiro-fluxo-para-validar-com-os-dois-clientes) detalha as operações e o teste de concorrência.
