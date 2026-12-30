# 069 · Hierarquia dos cartões com Inter

Leia o [acordo comum](../../lotes/024-identidade/integracao.md). Escopo exclusivo de escrita em `src/features/treinos/equipamentos/index.tsx`, `src/features/treinos/biblioteca/lista.tsx`, `src/features/treinos/catalogo.tsx`.

C1 · A estrutura de Equipamentos e Exercícios está pronta. Refinar de acordo com o visual aprovado com a nova Inter. Contagem clicável azul e mais leve que o título com espaço para a seta, Editar delineado no equipamento com altura confortável de 36, nome em 18. Ver ficha e Cadastrar em azul. Labels, chips e ação secundária com pesos diferentes. Filtros de equipamento com altura 44, borda leve e Busca de largura até 440. Preservar as duas vistas e os fluxos, inclusive ações visíveis na tela estreita. Em Relacionados usar FotoExercicio exercicio={e} mostrarEquipamento={false} em vez de reconstruir o objeto.
C2 · Evitar controles de mesmo peso que os títulos. Alinhar a linha de ações dos cartões mesmo quando quebra o título. Manter indicação legível de nível, filtros ativos sem turquesa excessivo, interações acessíveis e estados claros e escuros. Sem adicionar dependências ou ícones ao catálogo, sem mudar nomes usados pelo navegador nem refatoração ampla.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 069` e `node .agents/fluxo.mjs conferir 069` na raiz.
