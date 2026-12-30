# 067 · Catálogo, ficha e edição de exercícios

Leia o [acordo comum](../../lotes/023-biblioteca/integracao.md). Escopo exclusivo de escrita em `src/features/treinos/catalogo.tsx`, `src/features/treinos/biblioteca/`, `qa/painel/biblioteca.test.mjs`, `backend/qa/navegador/painel.cjs`.

C1 · Reproduzir a prévia em grade/lista, contagem, busca por sinônimo, filtros individuais removíveis de grupo muscular principal, equipamento e dificuldade e paginação reais. Aceitar equipamentoInicial conforme acordo. Usar destaques da base comum para as seis imagens. Preservar crédito, tradução, sinônimos e mídia. Sem carregar o catálogo inteiro.
C2 · Ficha lateral com imagem, título, dificuldade, instruções e atributos, sinônimos recolhíveis, crédito e botão de edição. Criar e editar em painel lateral, instruções com contador, preservar upload e acesso restrito ao vídeo e arquivamento com confirmação. Manter FichaExercicio nos modelos e fluxo de selecionar exercício em prescrições sem edição nesse contexto nem adição duplicada. Tratamento de erros e permissões obrigatório.
C3 · Testar filtros e ações. Ajustar o ensaio de navegador ao novo rótulo e ficha lateral sem retirar validações de busca, falha e nova tentativa, créditos, abertura e fechamento em 390 e 1440. Coordenador executa ensaio real. Desktop e celular, claro e escuro.

Verifique a entrega individual como descrito no acordo. Use `node .agents/fluxo.mjs pedido 067` e `node .agents/fluxo.mjs conferir 067` na raiz.
