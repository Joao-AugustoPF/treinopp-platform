# 066 · Navegação e equipamentos

Leia o [acordo comum](../../lotes/023-biblioteca/integracao.md). Escopo exclusivo de escrita em `src/features/treinos/treinos-lista.tsx`, `src/features/treinos/equipamentos/`, `qa/painel/equipamentos.test.mjs`.

C1 · Reproduzir a prévia aprovada. Remover títulos redundantes e molduras externas da biblioteca, abas com ícones e linha de seleção, “Modelos”, “Treinos de alunos”, “Exercícios”, “Equipamentos”. Conservar as funções das primeiras duas abas. Equipamentos em módulo próprio com grade/lista, nome, categoria, foto grande, total real clicável para exercícios filtrados, edição óbvia, busca, categorias por tipo, ordem, paginação no servidor. Proteger estados sem tipo.
C2 · Edição lateral simplificada da última prévia, nome na academia, tipo com categoria derivada, trocar imagem com galeria de seis, três exercícios relacionados do tipo escolhido e total da API, salvar e cancelar, arquivar com confirmação somente em edição. Validação, tratamento de conflito, permissões e atualização de dados sem recarregar. Mostrar seis sugestões de cadastro com foto se ainda não existe equipamento, explicitamente distintas de registros reais, sem salvar antes de confirmar. Permitir cadastro manual e registros antigos sem tipo.
C3 · Teste novas regras de equipamento com casos positivos e negativos. Não alterar os outros fluxos de treinos. Desktop e celular, claro e escuro.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 066` e `node .agents/fluxo.mjs conferir 066` na raiz.
