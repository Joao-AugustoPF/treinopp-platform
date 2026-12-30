# ENTREGA
Versão 82f541de0b6545a4

## Resultado
- R01 · Removido autoComplete incompatível do slot do DatePicker.
- R02 · Treinador retorna campo e mensagem estruturados, direciona foco ao CEP por referência e abre apenas o grupo necessário. Erros são exibidos junto aos campos e limpos na edição. Endereço fica bloqueado durante o envio nos dois diálogos. Aluno usa referências estáveis sem registrar campos novamente durante renderização.
- R03 · Academia e perfil usam o validador compartilhado em seus componentes. Erros de telefone e CEP recebem foco e mensagem local. Aluno exige telefone mesmo quando o valor inicial está vazio. Validação aceita DDI 55 sem sinal. Valores legados não editados são preservados.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/gestao.test.mjs qa/painel/alunos.test.mjs qa/painel/treinadores.test.mjs qa/painel/cadastros.test.mjs qa/painel/validacoes-cadastro.test.mjs · 41 passaram.
- Raiz · node node_modules/eslint/bin/eslint.js --max-warnings 0 nos oito arquivos TS/TSX atribuídos · passou.
- Raiz · node node_modules/prettier/bin/prettier.cjs --check nos nove arquivos alterados · passou.
- Raiz · node .agents/fluxo.mjs conferir 090 · versão acima.

## Devolução e limites
- Os componentes recebem o validador compartilhado. Os módulos puros mantêm validação padrão independente para execução direta dos testes Node.
- Foco visual, ViaCEP e persistência dependem da integração em navegador conduzida pelo Codex. Não executei build, navegador ou typecheck global.
