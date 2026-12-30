# ENTREGA
Versão a7364f3875724f0f

## Resultado
- C1 · CampoReais compartilha TextField com símbolo, teclado decimal e apresentação brasileira fora do foco. O texto do pai permanece intacto ao focar ou sair. Planos e caixa usam o campo.
- C2 · Normalização aceita colagem brasileira inequívoca antes dos conversores existentes. Caixa valida e foca o campo antes de enviar. Planos mantêm validação e foco. Testes de valores válidos e inválidos em campos-reais.test.mjs.
- C3 · Avaliação sugere o próximo tipo disponível, desabilita duplicatas e impede adicionar quando esgotados. Valor inválido recebe foco e ajuda. Unidades legíveis preservam os códigos da API.

## Verificações
- raiz · `node --experimental-transform-types --test qa/painel/campos-reais.test.mjs qa/painel/planos.test.mjs qa/painel/caixa.test.mjs qa/painel/financeiro.test.mjs qa/painel/treinadores.test.mjs` · 35 testes aprovados.
- raiz · `node node_modules/eslint/bin/eslint.js --max-warnings 0` nos cinco arquivos TS/TSX da ficha · aprovado.
- raiz · `node node_modules/prettier/bin/prettier.cjs --check` nos seis arquivos da ficha · aprovado.
- raiz · decodificação UTF-8 estrita e verificação de U+FFFD nos seis arquivos · aprovado.

## Devolução e limites
- Conferência visual e integração ficam com o Codex conforme o acordo do lote. Nenhum navegador, build ou serviço externo foi executado.
