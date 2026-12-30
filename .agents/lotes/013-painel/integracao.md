# 013 · Atualização do painel


Sem commit, push, publicação ou acesso a dados de outros projetos. Não use credenciais externas, não leia .env nem grave tokens nos logs. O frontend que já existe é a referência visual, preserve o tema, menu, rotas e adaptação ao celular. Só o servidor e a base de dados começam do zero. Não adicione dependências, não altere gerados, .agents (exceto entrega), C:/src/treinup-app ou aplicativos em execução. Use os comandos em PowerShell.

```powershell
$env:Path = "$env:LOCALAPPDATA\treinopp-tools\node-v22.14.0-win-x64;$env:LOCALAPPDATA\treinopp-tools\go1.27.5\go\bin;" + $env:Path
```

No painel use `src/lib/treinopp.ts`, tipos `Api['Schema']` do OpenAPI, `request<T>('/me')`, `pages<T>` e `academyPath(id, '/alunos')`. O caminho é relativo a /v1. A opção body recebe o objeto ou Blob. `ApiError` tem status, code e message. Páginas no servidor começam em 0. Separe estado de UI, acesso aos dados e tradução de formatos. Não monte um monolito React. Campos reais, ações funcionais, carregamento, erro, vazio e nova tentativa. Evite any e coerções sem validação. Oculte ações proibidas mas trate erros da API. Não vaze dados de outra academia no cache.

**Verificação individual** · No painel, adicione casos de teste de lógica pura em qa/painel no escopo da ficha, rode com `node --experimental-transform-types --test caminho.test.mjs` e `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/ID.tsbuildinfo` com ID próprio, registre erros de outros escopos à parte. Use Prettier e eslint só nos seus arquivos TS alterados, corrija o que gerou. Na API, em backend/, gofmt, go vet e go test -count=1 nos pacotes tocados, node --check dos scripts, leitura do JSON e testes específicos. Não execute geração, Docker, servidores, build Next ou ensaio de conjunto. Eles são do coordenador. Confira os arquivos novos e ambos os diffs Git, registre sua entrega conforme .agents/luna.md. Pare de editar e avise o coordenador.

A base deste lote já contém Next.js 16, React 19, MUI 9 e MUI X 9, com correções de compatibilidade, ícones locais e um único lockfile. Mantenha os contratos e os componentes do tema. A sessão do Keycloak e a API Go já funcionam. A interface de referência é a dashboard que existia no repositório. O objetivo é eliminar regressões e pontos concretos de manutenção sem criar um painel novo. Rode Prettier e ESLint com zero avisos em todos os TS/TSX do escopo e não edite arquivos gerados. Use o script do Node indicado, com o cache tsc de seu próprio número. Na revisão lemos arquivos novos e ambos os diffs do Git.

Não adicione nomes de ícones que não existam no inventário de src/components/iconify/icones.json. Se precisar de um nome atual em uso, não remova o último uso existente sem avisar o coordenador. Não troque as verificações por snapshots do código. Se precisar de types do React para um teste, prefira import type e lógica sem dependência do DOM. Não rode yarn install ou npm install no painel.

**Integração** · Catálogo de ícones conferido, tipo de rotas, testes do painel, lint e formatação, build limpo. Verificar via Chromium e API real o login e a navegação com teclado e no menu móvel, tema, tabelas com paginação e filtros, cadastro de aluno, plano, dados do calendário e do catálogo, ficha, referências de vídeo e isolamento de academia. Conferir os componentes no desktop e em 390 px, sem regressão de renderização de servidor. A homologação operacional faz parte do lote seguinte.
