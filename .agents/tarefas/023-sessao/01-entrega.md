# ENTREGA
Versão c79c94bc25588c8a

## Resultado
- C1 · As telas MUI existentes abrem login, cadastro e recuperação pelo provedor. A saída usa formulário POST. O contexto tipado consulta /me, trata 401, falha de rede e nova tentativa. Os testes cobrem retorno seguro, sessão inválida e expiração sem repetição de /me.
- C2 · O contexto expõe vínculo, academia e papel ativos a partir de /me. O painel oferece criação, aceite de convite de aluno ou equipe e seleção no cabeçalho. A seleção é validada por conta e vínculo, com escolha explícita após revogação. Os testes cobrem papéis simultâneos, seleção e perfil.
- C3 · O seletor permanece acessível no cabeçalho móvel. Os diálogos adaptam-se à tela. A troca recarrega a raiz para limpar os caches legados e o React Query usa uma instância por conta, academia e papel. Os testes cobrem convite inválido, erro de conexão e autorização.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/sessao.test.mjs` · 7 testes aprovados.
- Raiz · ESLint nos arquivos TS e TSX alterados · aprovado sem erros ou avisos.
- Raiz · Prettier `--check` nos arquivos TS, TSX e no teste · aprovado.
- Raiz · `git diff --check` e `git diff --cached --check` no escopo · aprovados. Git avisou sobre conversão futura de finais de linha.
- Raiz · `node node_modules/typescript/bin/tsc --noEmit --tsBuildInfoFile node_modules/.tmp/023.tsbuildinfo` · falhou em consumidores fora do escopo. `avaliacao-form.tsx` acessa `user.accessToken` em duas linhas e `agenda-form.tsx` passa `string | undefined` a um parâmetro `string`. O coordenador assumiu a compatibilidade desses consumidores.
- Raiz · `node .agents/fluxo.mjs conferir 023` · versão acima.

## Devolução e limites
- A verificação de tipos permanece pendente até a correção dos consumidores pelo coordenador.
- A execução real com Keycloak, os fluxos no navegador e a comparação visual desktop e celular ficam para a integração do lote.
- O export da chave JWT legada permanece por causa de um consumidor externo ao escopo. A sessão nova não fornece tokens ao navegador.
