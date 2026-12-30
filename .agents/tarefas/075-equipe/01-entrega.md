# ENTREGA
Versão 3bbe5381b2643cbf

## Resultado
- C1 · Caixa com avatares, resumo, estado, responsável, canal e horário, seleção por teclado, painel de mensagens e balões por direção. Disponibilidade mostra o estado atual e mantém a ação de alteração. Gestão de canal e automações agrupada. Estado e Minhas conversas visíveis, filtros avançados recolhíveis com contagem e limpeza completa. Fluxos de autorização, revogação, edição, respostas, IA, transferência e paginação mantidos em atendimento-view.tsx e conversa-view.tsx. Seletor da conversa e controles do roteiro de atendimento preservados.
- C2 · Lista de treinadores com busca de lupa, filtro de status na mesma altura, botão com ícone, nome com avatar e especialidades na grade e cartões em telas menores. Formulário com identificação primeiro, especialidades e foto, seções opcionais recolhidas, confirmação ao descartar alterações e erro focável. Título e ações ficam fora da área rolável. Regras, paginação, links, ativação e inativação preservados.
- C3 · Rótulos e foco do diálogo, controles de expansão, mensagens de carregamento, vazio e falha com nova tentativa. Testes cobrem alterações aninhadas do formulário e contagem e limpeza dos filtros.

## Verificações
- Raiz · node --experimental-transform-types --test qa/painel/treinadores.test.mjs qa/painel/atendimento.test.mjs · 22 passaram, 0 falhas.
- Raiz · node_modules/.bin/eslint --max-warnings 0 nos seis arquivos TS/TSX alterados · passou.
- Raiz · node_modules/.bin/prettier --check nos seis arquivos TS/TSX alterados · passou.
- Raiz · compilador TypeScript, tsconfig.json sem escrita incremental, diagnósticos filtrados para src/features/atendimento e src/features/treinadores · 0 diagnósticos.
- Raiz · node .agents/fluxo.mjs conferir 075 · versão acima.

## Devolução e limites
- As diferenças de desktop e celular foram conferidas no código responsivo. A validação visual no navegador e a integração ficam com o coordenador, conforme o acordo do lote.
