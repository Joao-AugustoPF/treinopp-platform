# 085-treino · Perfil e agenda do treinador, avaliações e detalhes de treinos

- C1 · Ajuste perfil do treinador (em treinador-cadastro.tsx só TreinadorPerfil e auxiliares exclusivos dele), agenda, disponibilidade, bloqueios, avaliações, reagendamento e progresso. Hierarquia padronizada, ação principal clara, rótulos legíveis, grupos e horários bem identificados, boa leitura em telas pequenas e grandes. Não altere lista e cadastro de treinador aprovados. Preserve fuso, regras, campos, PDF, permissões, dados e ações.
- C2 · Melhore a apresentação dos detalhes do treino, prescrição e sugestões. Em treinos-lista somente diálogos se necessário. Preserve abas, grade, busca, modelos, integração de IA, revisão humana, papéis e todas as ações. Não altere biblioteca, equipamentos nem a edição de exercícios já aprovados.
- C3 · Mantenha os textos e seletores de qa/navegador/treinos.mjs e produto.mjs. Trate estados vazios, erros, foco e layout sem transbordar. Nada de reescrever lógica.

## Verificações

Seguir o acordo do lote. Na raiz testar qa/painel/treinadores.test.mjs qa/painel/treinos.test.mjs qa/painel/biblioteca.test.mjs qa/painel/horarios.test.mjs. Preservar todas as demais telas e dados. Em caso de regressão corrigir apenas o próprio escopo.
