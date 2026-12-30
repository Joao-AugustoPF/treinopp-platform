# ENTREGA
Versão 209b787a0e785716

## Resultado
- C1 · Indicadores com rótulos curtos e dicas por escopo em `aluno-list-view.tsx` e `aluno-card.tsx`. Cadastro e edição agrupam dados pessoais, contato, vínculo, limites e endereço recolhível. A confirmação protege alterações e a validação direciona o foco ao campo. A chave do formulário inclui conta, espaço, papel e aluno.
- C2 · `aluno-foto.ts`, `aluno-foto.tsx` e `aluno-avatar.tsx` oferecem envio, câmera, prévia e remoção. A câmera encerra os tracks ao fechar e ao receber uma resposta tardia após desmontagem. O envio ocorre ao salvar; falha no envio impede o cadastro e nova tentativa reutiliza o arquivo enviado. A ficha e a listagem consultam mídia temporária. Testes cobrem formatos, tamanho, transformação de foto ausente/nula e erros no envio e no cadastro.
- C3 · `acompanhamento-view.tsx` apresenta filtro, critérios, resultados, estado vazio e histórico com notas. A URL preserva dias, página e origem. A lista usa os dados e a paginação da API; o critério inclui inativos e ativos com o mínimo de dias desde a atividade ou cadastro. Datas usam o fuso do espaço. Testes cobrem filtros, navegação, datas e concordância.

## Verificações
- Raiz · `node --experimental-transform-types --test qa/painel/alunos.test.mjs qa/painel/acompanhamento.test.mjs` · 18 passaram, 0 falhas; avisos esperados do Node sobre transformação de tipos e módulos.
- Raiz · `node_modules/.bin/eslint.cmd --max-warnings 0` nos 13 arquivos TS/TSX tocados nesta rodada · passou.
- Raiz · `node_modules/.bin/prettier.cmd --check` nos mesmos arquivos e nos dois testes · passou.
- Raiz · `node scripts/icones.mjs --check` · 72 ícones locais conferidos.
- Raiz · `node_modules/.bin/tsc.cmd --noEmit --incremental false --pretty false` · passou.
- Raiz · `git diff --check -- src/features/alunos src/features/acompanhamento src/components/iconify/icones.json qa/painel/alunos.test.mjs qa/painel/acompanhamento.test.mjs` · passou.

## Devolução e limites
- Contrato `fotoId` e operação de mídia dependem da tarefa 076. A integração do lote deve confirmar o contrato atualizado e os fluxos reais.
- Navegador e comparação visual em desktop e celular ficam para a integração, conforme o acordo e o pedido do usuário. A câmera depende de permissão e contexto seguro do navegador.
