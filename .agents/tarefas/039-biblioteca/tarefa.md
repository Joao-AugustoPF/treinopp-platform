# 039 · Ficha e pesquisa dos exercícios em telas pequenas

Leia o [acordo comum](../../lotes/013-painel/integracao.md). Escopo exclusivo de escrita em `src/features/treinos/catalogo.tsx`, `src/features/treinos/biblioteca/`, `qa/painel/biblioteca.test.mjs`.

- C1 · No desktop preserve a tabela atual. No celular de 390px a tabela com quatro colunas do catálogo corta músculos, dificuldade e todas as ações. Faça uma apresentação compacta responsiva em uma coluna, com o mesmo tema e sem duplicar ações acessíveis nem montar duas mídias. Mostrar nome, músculos, dificuldade, detalhe expansível, editar e arquivar para quem tem permissão. Garanta tradução e nome acessível, foco e quebra de textos longos. A identificação do exercício e os créditos do MoveKit devem continuar visíveis.
- C2 · Preserve filtros, busca por nome/sinônimos em português e inglês, paginação, estados vazio e erro, permissões e histórico. A ficha deve manter instruções, dicas, músculos, equipamento e informações disponíveis no registro. Só permita tocar uma mídia privada cadastrada pela academia. Não busque ou distribua os vídeos de teste de MoveKit. Não crie chamadas para todos os 708 itens.
- C3 · Separe componentes do catálogo se permanecer grande. Teste lógica real da apresentação ou dos estados de seleção e acessibilidade sem expressões regulares no código-fonte. Não mexer no contrato, regras de prescrição, modelos, demais seções ou app Expo. Vou testar busca, expansão e vídeo pelo navegador.

**Verificação** · Use as verificações individuais do acordo, testes positivos e negativos da ficha e `node .agents/fluxo.mjs conferir 039`. Os testes reais do conjunto são do coordenador. A reversão de SQL e o descarte do banco aplicam-se exclusivamente a ensaios novos, sem dados reais.
