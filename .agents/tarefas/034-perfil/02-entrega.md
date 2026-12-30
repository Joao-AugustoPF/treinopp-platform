# ENTREGA
Versão 45ab710700018366

## Resultado
- P1-034-I · O perfil agora é consultado uma vez em `AuthProvider` e fornecido ao formulário por `PerfilContext`. A atualização do formulário modifica o mesmo perfil usado pela sessão e pela foto do cabeçalho. O isolamento do `QueryProvider` permanece intacto.
- `usePerfilDaConta` recebe a seleção diretamente e não importa a autenticação. A chave por conta, academia e papel e a validação do titular permanecem ativas.
- `qa/painel/identidade.test.mjs` verifica a leitura do mesmo perfil e atualizador em dois caches SWR distintos, incluindo a mudança de nome e foto.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/sessao.test.mjs qa/painel/identidade.test.mjs` · 15 testes passaram.
- Raiz · Prettier `--check` e ESLint nos quatro arquivos TypeScript alterados nesta rodada · passaram.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/034.tsbuildinfo` · passou.
- Raiz · `git diff --check` e `git diff --cached --check` no escopo · passaram.
- Raiz · `node .agents/fluxo.mjs conferir 034` · versão acima.

## Devolução e limites
- O teste automatizado cobre a passagem do contexto entre caches distintos. A confirmação imediata no navegador será repetida pelo coordenador. Não foram iniciados servidores.
