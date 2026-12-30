# ENTREGA
Versão b64c96bb489c244b

## Resultado
- C1 · R01 · O seletor recebe foco ao abrir, valida texto livre na confirmação, mantém o último fuso válido para cancelar a troca e usa o identificador da opção selecionada. Latitude e longitude indicam o erro no próprio campo e recebem foco.
- C2 · R02 · Removida a exibição adicional de telefone quando há nome. O consentimento apresenta exemplo internacional sem preencher o campo.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/gestao.test.mjs qa/painel/identidade.test.mjs qa/painel/automacoes.test.mjs qa/painel/canais.test.mjs qa/painel/atendimento.test.mjs qa/painel/fusos.test.mjs · 40 testes aprovados.
- Raiz · node node_modules/eslint/bin/eslint.js --max-warnings 0 nos oito arquivos TS e TSX da ficha · aprovado.
- Raiz · node node_modules/prettier/bin/prettier.cjs --check nos nove arquivos da ficha · aprovado.
- Raiz · node .agents/fluxo.mjs conferir 093 · versão acima.

## Devolução e limites
- R01 · A confirmação de texto livre agora marca a validação e há opção de restaurar o último fuso válido. Os erros das coordenadas são associados aos campos.
- R02 · A lista e a conversa preservam a exposição anterior. O exemplo orienta a digitação do DDI.
- A validação interativa por teclado e a comparação visual permanecem para a integração do Codex. Sem navegador, build ou typecheck global.
