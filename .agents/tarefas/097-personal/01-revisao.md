# APROVADA
Versão 07b2d1cab54c6dd3

- C1 conferido no vínculo da sessão do painel, TenantContext e serviço de treinos do app, autorização de leitura, atribuição e edição na API e consultas de listagem. O documento distingue o titular do espaço do treinador comum e registra o custo das requisições e a possibilidade de desatribuir aluno na edição.
- C2 e C3 conferidos em backend com node --check qa/cenarios/personal-online.mjs e node qa/testar.mjs. O cenário criou dois vínculos de alunos e recusou acesso ao treino do outro e ao espaço alheio. O personal consultou séries simultâneas com cargas distintas preservadas e paginação sem misturar prescrições. A suíte validou 162 operações e removeu o banco de ensaio. Não é um teste de capacidade de produção.
