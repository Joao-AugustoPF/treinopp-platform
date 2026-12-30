# INTEGRADA
Versão 043/02/8f50ad2ae84f33ca 044/02/8f908305b8d2f1ac

## Evidência

- Antes de distribuir o trabalho, reproduzi o bloqueio do lote 014 ao abrir o servidor do Next. O teste novo falhou com a implementação anterior por `Fora do escopo do lote: next-env.d.ts`. Mantive os blocos oficiais de documentação e atualização emitidos pelo Next em `AGENTS.md`. O arquivo continua sob comparação integral.
- O verificador compara os dois imports de tipos de rota da raiz quando mudam juntos. Mantém o controle de alterações manuais, exclusões e mudanças no índice. A pasta `.agents` continua reservada ao coordenador. Nenhum agente altera o programa que examina a sua entrega.
- Na raiz com Node 22.14, `node --test .agents/fluxo.test.mjs` passou nos oito testes em repositórios temporários, com arquivo já alterado, arquivo rastreado limpo, finais de linha LF e CRLF, conteúdo manual, import incompleto, edição no índice, remoção e alteração de `AGENTS.md`. A formatação e a sintaxe dos dois módulos passaram.
- `npm run test` passou nos 110 casos do painel. `npm run typecheck` gerou os tipos e conferiu o TypeScript. `npm run build` passou. O Node avisa sobre o carregamento experimental de TypeScript sem tipo de módulo explícito durante os testes. Conferi as duas versões das entregas com `node .agents/fluxo.mjs integrar` antes e depois de gerar tipos, depois do build e com o servidor de desenvolvimento ativo. A assinatura ficou idêntica. Os dois projetos passaram em `git diff --check` com o fim de linha do lockfile do app considerado no Windows.
- No Chromium local, a raiz abriu o login e o botão Entrar chegou à tela do Keycloak na porta 18981. O 401 da consulta inicial sem sessão é esperado. A prontidão da API respondeu 200. O projeto local estava sem usuários e academias de ensaio.
- Reproduzi a migração em pasta temporária com os dois JSON da revisão `cbc2d87cd509eee820e0ea661379e3e7842cec09`, sem acesso à rede. O SQL é idêntico ao do projeto. Conferi no PostgreSQL 708 identificadores e 708 slugs distintos, sendo 418 iniciantes, 240 intermediários e 50 avançados. O Supino reto com barra é intermediário, por isso o roteiro limpa o filtro antes de buscar. Conferi os links e os limites da licença no [plano](../../../PROXIMAS-ETAPAS.md) e no [roteiro](../../../HOMOLOGACAO.md).

A validação de ponta a ponta, a restauração e as medições constam no [lote 014](../014-homologacao/01-integracao.md). Seguem pendentes os testes em serviços de terceiros com credenciais de homologação e em aparelhos com as configurações reais. A entrega é local, sem publicação.
