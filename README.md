# TreinOPP

[Configurar personal, atendimento, IA e cobranças](backend/INTEGRACOES.md) · [Iniciar o ambiente local](backend/dev/README.md) · [Navegação e desempenho](backend/dev/NAVEGACAO.md)

Painel de gestão em Next.js 16, React 19 e MUI 9, [aplicativo Expo para o aluno](https://github.com/Joao-AugustoPF/treinup-app) e [API Go](backend/README.md) com PostgreSQL. Os clientes entram pelo mesmo Keycloak e compartilham as regras de acesso do espaço. Academias e personal trainers já recebem [708 exercícios em português](backend/catalogo/README.md). O ambiente local começa sem dados do Appwrite.

## Executar em desenvolvimento

Para o piloto com HTTPS, siga o [guia de publicação e operação](operacao/README.md). Os comandos abaixo são do ambiente local.

Use Docker com Compose, Go 1.25 ou superior, [Node 22.14](.nvmrc) e Yarn 1.22.22. As [instruções do Windows](backend/README.md#ferramentas-locais-no-windows) também mostram como usar as ferramentas locais da revisão. Na raiz do painel, inicie os serviços e depois a API.

```powershell
node backend/dev/ambiente.mjs up
node backend/dev/api.mjs
```

Para habilitar as telas de atendimento, inicie `node backend/dev/api.mjs mensagens` em outro terminal. Confira a [saúde do serviço de mensagens](http://127.0.0.1:18985/healthz). A conexão a um provedor exige configuração própria.

Em um terminal livre na mesma pasta, inicie o painel.

```powershell
yarn install --frozen-lockfile
yarn dev
```

1. Abra o [painel local](http://127.0.0.1:8082/), cadastre uma conta de desenvolvimento e abra a confirmação no [Mailpit local](http://127.0.0.1:18984/). Use endereços fictícios.
2. O painel mostra o número da conta. Na raiz, execute `node backend/dev/api.mjs liberacao liberar NUMERO academia` ou troque o último argumento por `personal`. Clique em **Verificar liberação**, crie o espaço e selecione o papel de administrador. Cada liberação vale para uma criação. Quem recebeu convite pode aceitá-lo diretamente. Abra **Treinos → Biblioteca** e busque por `Supino reto com barra` ou `barbell bench press`. Cada academia pode personalizar os exercícios sem alterar as demais.
3. Cadastre um aluno e gere um convite. No [projeto Expo](https://github.com/Joao-AugustoPF/treinup-app), use a conta correspondente para aceitar o convite. Em desenvolvimento local, o checkout do app fica ao lado do painel em `../treinup-app`. O README daquele repositório explica o emulador.
4. Para conferir o serviço, abra a [saúde da API](http://127.0.0.1:18980/healthz). Ao encerrar, interrompa os processos iniciados e execute `node backend/dev/ambiente.mjs down`. Os volumes são persistentes. Preserve os arquivos de configuração gerados em `backend/dev/.local`. Nunca os publique.

As mensalidades admitem baixa manual. Na cobrança online, cada espaço vincula a sua conta do Mercado Pago por OAuth e recebe diretamente. As verificações locais usam um provedor de teste controlado. A ativação do checkout exige credenciais próprias, callback e webhook configurados e homologação externa. Uma página de retorno não comprova pagamento.

## Verificações

Em desenvolvimento use o [ambiente local](backend/dev/README.md). Para testar as regras, prefira o ensaio que cria sua própria base temporária e confere o [OpenAPI](backend/api/openapi.yaml). Os comandos abaixo começam na raiz.

```powershell
yarn icones:check
yarn test
yarn typecheck
yarn lint
yarn fm:check
yarn build
node backend/ci/verificar.mjs rapido
node backend/ci/verificar.mjs postgres
```

Os ícones usados pelo painel ficam no bundle. Após alterar ícones, rode `yarn icones`, confira o arquivo gerado e mantenha os [créditos e licenças](public/creditos.txt). A [revisão inicial](MELHORIAS.md) usa o commit [e8a66f3](https://github.com/Joao-AugustoPF/treinopp-platform/tree/e8a66f343409af6736b891a2f5d850cb0d4c72e0) como referência visual. Consulte a [arquitetura](ARQUITETURA.md) e as [etapas com evidências](PROXIMAS-ETAPAS.md).

Consulte o [roteiro de homologação e recuperação](HOMOLOGACAO.md) para conferir o painel no navegador, avaliar o tempo de resposta, restaurar uma cópia e preparar a versão candidata.

## Ciclos de desenvolvimento

Use `node .agents/fluxo.mjs` para consultar a fila. O [guia](.agents/README.md) e as [regras](AGENTS.md) explicam como iniciar um novo lote, separar arquivos entre implementadores e exigir uma revisão independente. Preserve as mudanças já integradas, mesmo sem commit. Um pedido reutilizável para o Codex é

> Prepare o próximo lote para o objetivo informado. Execute até três subagentes gpt-6-luna em paralelo, cada um com escopo exclusivo. Revise o código, devolva os defeitos com testes que os reproduzam, repita a revisão e só encerre depois de verificar o conjunto. Preserve o visual do painel e as funções do app.
