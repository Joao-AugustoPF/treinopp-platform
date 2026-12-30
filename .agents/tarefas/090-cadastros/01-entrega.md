# ENTREGA
Versão 9bebe1bb0011c387

## Resultado
- C1 · Aluno e treinador usam CampoBR e CamposDeEndereco. Academia e perfil usam os mesmos campos. Telefones, CPF e CEP novos são enviados sem pontuação. Valores legados não alterados são preservados. Máscaras de apresentação em detalhes e tabelas. Regras e conversões cobertas pelos testes de cadastro.
- C2 · CPF completo com dígitos divergentes gera aviso. Telefone e CEP incompletos são recusados. Aluno abre o endereço em erro e direciona o foco. Treinador direciona o foco aos campos principais. Diálogos adaptados à largura móvel, com preenchimento automático em campos compatíveis.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/gestao.test.mjs qa/painel/alunos.test.mjs qa/painel/treinadores.test.mjs qa/painel/cadastros.test.mjs qa/painel/validacoes-cadastro.test.mjs` · 41 passaram, zero falhas.
- Raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0` nos oito arquivos TS/TSX atribuídos · passou.
- Raiz · `node node_modules/prettier/bin/prettier.cjs --check` nos nove arquivos alterados · passou.
- Raiz · `node .agents/fluxo.mjs conferir 090` · versão acima.

## Devolução e limites
- Integração depende dos componentes compartilhados da 089. Consulta de CEP, foco visual, responsividade e persistência no painel precisam da integração em navegador conduzida pelo Codex. Não executei navegador, build ou typecheck global conforme o acordo.
